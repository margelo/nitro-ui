import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const devServerPath = resolve(import.meta.dir, '../src/dev.ts')
let app: string

beforeAll(async () => {
  app = await mkdtemp(join(import.meta.dir, 'broken-probe-'))
  await mkdir(join(app, 'src'))
  await writeFile(join(app, 'src/index.ts'), 'globalThis.probeValue = 1\n')
  await writeFile(join(app, 'broken-plugin.ts'), "export default function brokenPlugin() { throw new Error('This plugin is broken.') }\n")
})

afterAll(async () => {
  await rm(app, { recursive: true, force: true })
})

async function freeURL() {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port
  await probe.stop()
  return `http://localhost:${port}`
}

function collect(stream: ReadableStream<Uint8Array>) {
  const decoder = new TextDecoder()
  const box = { text: '' }
  void (async () => { for await (const chunk of stream) box.text += decoder.decode(chunk, { stream: true }) })()
  return box
}

async function startBroken() {
  const url = await freeURL()
  const proc = Bun.spawn([
    process.execPath, devServerPath, join(app, 'src/index.ts'),
    '--ios-project', join(app, 'ios/App.xcodeproj'),
    '--ios-scheme', 'App',
    '--react-compiler', 'false',
    '--root', app,
    '--plugins', '["./broken-plugin.ts"]',
  ], { cwd: app, env: { ...process.env, NITRO_DEV_SERVER_URL: url }, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' })
  const out = collect(proc.stdout)
  const err = collect(proc.stderr)
  const deadline = Date.now() + 20000
  while (!out.text.includes(`NitroUI waiting on ${url}`)) {
    if (proc.exitCode !== null || Date.now() > deadline) throw new Error(`server did not start: exit=${proc.exitCode}\nstdout:${out.text}\nstderr:${err.text}`)
    await Bun.sleep(20)
  }
  return { url, proc, out, err }
}

async function status(url: string) {
  try { return (await fetch(url)).status } catch (error) { return `fetch failed: ${String(error)}` }
}

test('stays up after /manifest starts a failing engine, and logs the failure', async () => {
  const s = await startBroken()
  try {
    expect(await status(`${s.url}/manifest?platform=ios`)).toBe(200)
    await Bun.sleep(1500)
    console.log('PROBE exitCode after manifest:', s.proc.exitCode)
    expect(s.proc.exitCode).toBeNull()
    expect(await status(`${s.url}/client.js`)).toBe(200)
    const appStatuses = [await status(`${s.url}/app.js?platform=ios`), await status(`${s.url}/app.js?platform=ios`)]
    console.log('PROBE app.js statuses:', JSON.stringify(appStatuses))
    expect(appStatuses).toEqual([500, 500])
    expect(await status(`${s.url}/manifest?platform=ios`)).toBe(200)
    expect(await status(`${s.url}/manifest?platform=android`)).toBe(200)
    await Bun.sleep(1000)
    expect(s.proc.exitCode).toBeNull()
    expect(await status(`${s.url}/client.js`)).toBe(200)
    const count = s.err.text.split('This plugin is broken.').length - 1
    console.log('PROBE stderr mentions of plugin error:', count)
    expect(count).toBeGreaterThan(0)
  } finally {
    console.log('PROBE stderr head:', s.err.text.slice(0, 600))
    s.proc.kill('SIGTERM')
    await s.proc.exited
  }
}, 40000)

test('a /hmr connection to a broken platform is refused and the server stays up', async () => {
  const s = await startBroken()
  try {
    const result = await new Promise<string>((done) => {
      const socket = new WebSocket(`${s.url.replace('http:', 'ws:')}/hmr?platform=android`)
      const timer = setTimeout(() => { socket.close(); done('timeout') }, 10000)
      socket.addEventListener('open', () => { clearTimeout(timer); socket.close(); done('open') })
      socket.addEventListener('error', () => { clearTimeout(timer); done('error') })
      socket.addEventListener('close', () => { clearTimeout(timer); done('close') })
    })
    console.log('PROBE hmr result:', result)
    expect(result === 'error' || result === 'close').toBe(true)
    await Bun.sleep(1500)
    expect(s.proc.exitCode).toBeNull()
    expect(await status(`${s.url}/client.js`)).toBe(200)
    expect(await status(`${s.url}/manifest?platform=android`)).toBe(200)
    expect(await status(`${s.url}/app.js?platform=android`)).toBe(500)
  } finally {
    s.proc.kill('SIGTERM')
    await s.proc.exited
  }
}, 40000)

test('concurrent first manifests for both platforms leave the server up', async () => {
  const s = await startBroken()
  try {
    const statuses = await Promise.all([
      status(`${s.url}/manifest?platform=ios`), status(`${s.url}/manifest?platform=android`),
      status(`${s.url}/manifest?platform=ios`), status(`${s.url}/manifest?platform=android`),
    ])
    console.log('PROBE concurrent manifest statuses:', JSON.stringify(statuses))
    expect(statuses).toEqual([200, 200, 200, 200])
    await Bun.sleep(1500)
    expect(s.proc.exitCode).toBeNull()
    expect(await status(`${s.url}/client.js`)).toBe(200)
  } finally {
    s.proc.kill('SIGTERM')
    await s.proc.exited
  }
}, 40000)
