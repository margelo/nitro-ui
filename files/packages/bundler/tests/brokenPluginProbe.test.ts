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

async function status(url: string) {
  try { return (await fetch(url)).status } catch (error) { return `fetch failed: ${String(error)}` }
}

test('stays up after /manifest starts a failing engine', async () => {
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
  try {
    const deadline = Date.now() + 20000
    while (!out.text.includes(`NitroUI waiting on ${url}`)) {
      if (proc.exitCode !== null || Date.now() > deadline) throw new Error(`server did not start: exit=${proc.exitCode}`)
      await Bun.sleep(20)
    }
    console.log('PROBE started')
    const manifest = await status(`${url}/manifest?platform=ios`)
    console.log('PROBE manifest status:', manifest)
    await Bun.sleep(1500)
    console.log('PROBE exitCode after manifest:', proc.exitCode)
    const client = await status(`${url}/client.js`)
    const appjs = await status(`${url}/app.js?platform=ios`)
    console.log('PROBE client.js:', client, 'app.js:', appjs)
    expect(manifest).toBe(200)
    expect(proc.exitCode).toBeNull()
    expect(client).toBe(200)
    expect(appjs).toBe(500)
  } finally {
    console.log('PROBE child stdout tail:', out.text.slice(-300).replace(/\n/g, ' | '))
    console.log('PROBE child stderr tail:', err.text.slice(-500).replace(/\n/g, ' | '))
    proc.kill('SIGTERM')
    await proc.exited
  }
}, 40000)
