import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const devServerPath = resolve(import.meta.dir, '../src/dev.ts')
const dependencySource = (value: string) => `export const value = ${JSON.stringify(value)}\nimport.meta.hot.accept()\n`

let app: string
let dependency: string
let url: string
let server: Bun.Subprocess<'ignore', 'pipe', 'inherit'>

beforeAll(async () => {
  app = await mkdtemp(join(import.meta.dir, 'manifest-probe-'))
  await mkdir(join(app, 'src'))
  const entry = join(app, 'src/index.ts')
  dependency = join(app, 'src/dependency.ts')
  await writeFile(entry, [
    "import { Platform } from 'nitro-ui-core'",
    "import { value } from './dependency'",
    "globalThis.devServerTest = [value, Platform.select({ ios: 'ios-value', android: 'android-value' })]",
  ].join('\n'))
  await writeFile(dependency, dependencySource('before'))
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port
  await probe.stop()
  url = `http://localhost:${port}`
  server = Bun.spawn([
    process.execPath, devServerPath, entry,
    '--ios-project', join(app, 'ios/App.xcodeproj'),
    '--ios-scheme', 'App',
    '--react-compiler', 'false',
    '--root', app,
    '--plugins', '[]',
  ], { cwd: app, env: { ...process.env, NITRO_DEV_SERVER_URL: url }, stdin: 'ignore', stdout: 'pipe', stderr: 'inherit' })
  await printed(server.stdout, `NitroUI waiting on ${url}`)
}, 30000)

afterAll(async () => {
  server.kill('SIGTERM')
  await server.exited
  await rm(app, { recursive: true, force: true })
})

function printed(stream: ReadableStream<Uint8Array>, text: string) {
  const { promise, resolve, reject } = Promise.withResolvers<void>()
  const decoder = new TextDecoder()
  let output = ''
  void (async () => {
    for await (const chunk of stream) {
      output += decoder.decode(chunk, { stream: true })
      if (output.includes(text)) resolve()
    }
    reject(new Error(`exited before "${text}":\n${output}`))
  })()
  return promise
}

function nextMessage(socket: WebSocket, type: string) {
  return new Promise<any>((resolve) => {
    socket.addEventListener('message', function listener(event) {
      const message = JSON.parse(String(event.data))
      if (message.type !== type) return
      socket.removeEventListener('message', listener)
      resolve(message)
    })
  })
}

async function manifest(platform: string, headers: Record<string, string> = {}) {
  const r = await fetch(`${url}/manifest?platform=${platform}`, { headers })
  const body = r.status === 200 ? await r.json() : null
  return { status: r.status, tag: r.headers.get('etag'), body: body as any }
}

test('cold android manifest answers and is consistent with /app.js', async () => {
  const t0 = performance.now()
  const cold = await manifest('android')
  const coldMs = performance.now() - t0
  const t1 = performance.now()
  const appRes = await fetch(`${url}/app.js?platform=android`)
  await appRes.text()
  const appMs = performance.now() - t1
  console.log(`PROBE cold manifest status=${cold.status} ${coldMs.toFixed(0)}ms app.js=${cold.body?.versions?.['app.js'] ?? 'absent'} tag=${cold.tag}; /app.js status=${appRes.status} ${appMs.toFixed(0)}ms etag=${appRes.headers.get('etag')}`)
  expect(cold.status).toBe(200)
  expect(cold.body.versions['client.js']).toBeDefined()
  if (cold.body.versions['app.js'] !== undefined) expect(`"${cold.body.versions['app.js']}"`).toBe(appRes.headers.get('etag'))
  const warm = await manifest('android')
  console.log(`PROBE warm android manifest tag=${warm.tag}`)
  expect(warm.tag).toBe(appRes.headers.get('etag'))
}, 20000)

test('ios and android bundle IDs differ', async () => {
  const ios = await fetch(`${url}/app.js?platform=ios`)
  await ios.text()
  const android = await manifest('android')
  const iosTag = ios.headers.get('etag')
  console.log(`PROBE ios=${iosTag} android=${android.tag}`)
  expect(iosTag).not.toBeNull()
  expect(iosTag).not.toBe(android.tag)
  const cross = await manifest('android', { 'If-None-Match': String(iosTag) })
  expect(cross.status).toBe(200)
}, 20000)

test('a hot patch invalidates the old tag (no stale 304)', async () => {
  const first = await fetch(`${url}/app.js?platform=ios`)
  await first.text()
  const oldTag = String(first.headers.get('etag'))
  expect((await manifest('ios', { 'If-None-Match': oldTag })).status).toBe(304)
  const socket = new WebSocket(`${url.replace('http:', 'ws:')}/hmr?platform=ios`)
  try {
    await nextMessage(socket, 'Connected')
    socket.send('ready:app')
    const patch = nextMessage(socket, 'Patch')
    await writeFile(dependency, dependencySource('edited'))
    expect((await patch).code).toContain('edited')
    const afterEdit = await manifest('ios', { 'If-None-Match': oldTag })
    console.log(`PROBE after patch status=${afterEdit.status} app.js=${afterEdit.body?.versions?.['app.js'] ?? 'absent'} tag=${afterEdit.tag} old=${oldTag}`)
    expect(afterEdit.status).toBe(200)
    expect(afterEdit.body.versions['app.js']).toBeUndefined()
    const rebuilt = await fetch(`${url}/app.js?platform=ios`)
    expect(await rebuilt.text()).toContain('edited')
    const newTag = rebuilt.headers.get('etag')
    expect(newTag).not.toBe(oldTag)
    const now = await manifest('ios', { 'If-None-Match': oldTag })
    console.log(`PROBE after rebuild status=${now.status} tag=${now.tag} new=${newTag}`)
    expect(now.status).toBe(200)
    expect(now.tag).toBe(newTag)
  } finally {
    socket.close()
  }
}, 20000)
