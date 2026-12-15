import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const devServerPath = resolve(import.meta.dir, '../src/dev.ts')
const evidence = process.env.EVIDENCE_DIR ?? '/tmp/evidence'
let app = ''
let url = ''
let server: Bun.Subprocess<'ignore', 'pipe', 'pipe'>
let stdout = ''
let stderr = ''

async function drain(stream: ReadableStream<Uint8Array>, onText: (text: string) => void) {
  const decoder = new TextDecoder()
  for await (const chunk of stream) onText(decoder.decode(chunk, { stream: true }))
}

async function waitFor(text: string, timeout = 30000) {
  const start = Date.now()
  while (!stdout.includes(text)) {
    if (server.exitCode !== null) throw new Error(`dev server exited ${server.exitCode}\nSTDOUT:\n${stdout.slice(-2000)}\nSTDERR:\n${stderr.slice(-2000)}`)
    if (Date.now() - start > timeout) throw new Error(`Timed out waiting for ${JSON.stringify(text)}\nSTDOUT:\n${stdout.slice(-2000)}\nSTDERR:\n${stderr.slice(-2000)}`)
    await Bun.sleep(25)
  }
}

beforeAll(async () => {
  app = await mkdtemp(join(import.meta.dir, 'console-log-'))
  await mkdir(join(app, 'src'))
  const entry = join(app, 'src/index.ts')
  await writeFile(entry, 'globalThis.consoleLogTest = 1\n')
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port
  await probe.stop()
  url = `http://localhost:${port}`
  server = Bun.spawn([
    process.execPath, devServerPath, entry,
    '--ios-project', join(app, 'ios/App.xcodeproj'), '--ios-scheme', 'App',
    '--react-compiler', 'false', '--root', app, '--plugins', '[]',
  ], {
    cwd: app,
    env: { ...process.env, NITRO_DEV_SERVER_URL: url, NO_COLOR: '1' },
    stdin: 'ignore', stdout: 'pipe', stderr: 'pipe',
  })
  void drain(server.stdout, (text) => { stdout += text })
  void drain(server.stderr, (text) => { stderr += text })
  await waitFor(`waiting on ${url}`, 60000)
}, 90000)

afterAll(async () => {
  server.kill('SIGTERM')
  await server.exited
  await mkdir(evidence, { recursive: true })
  await writeFile(join(evidence, 'dev-server-stdout.log'), stdout)
  await writeFile(join(evidence, 'dev-server-stderr.log'), stderr)
  await rm(app, { recursive: true, force: true })
}, 30000)

async function connect(platform: string) {
  const socket = new WebSocket(`${url.replace('http:', 'ws:')}/hmr?platform=${platform}`)
  await new Promise<void>((resolve, reject) => {
    socket.addEventListener('message', function listener(event) {
      const message = JSON.parse(String(event.data))
      if (message.type !== 'Connected') return
      socket.removeEventListener('message', listener)
      resolve()
    })
    socket.addEventListener('error', () => reject(new Error('socket error')))
  })
  return socket
}

test('prints iOS console output with platform and level', async () => {
  const socket = await connect('ios')
  try {
    socket.send(JSON.stringify({ level: 'warn', message: 'hello from ios' }))
    await waitFor('[JS ios] warn: hello from ios')
  } finally { socket.close() }
}, 60000)

test('labels Android output', async () => {
  const socket = await connect('android')
  try {
    socket.send(JSON.stringify({ level: 'log', message: 'hello from android' }))
    await waitFor('[JS android] log: hello from android')
  } finally { socket.close() }
}, 60000)

test('keeps a burst of messages in order', async () => {
  const socket = await connect('ios')
  try {
    for (let i = 0; i < 50; i++) socket.send(JSON.stringify({ level: 'info', message: `order-${i}` }))
    await waitFor('[JS ios] info: order-49\n')
    const positions = Array.from({ length: 50 }, (_, i) => stdout.indexOf(`[JS ios] info: order-${i}\n`))
    expect(positions.every((position) => position >= 0)).toBe(true)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
  } finally { socket.close() }
}, 60000)

test('prints a multi-line error intact', async () => {
  const socket = await connect('ios')
  try {
    socket.send(JSON.stringify({ level: 'error', message: 'Assertion failed: first line\nsecond line ✓' }))
    await waitFor('[JS ios] error: Assertion failed: first line\nsecond line ✓')
  } finally { socket.close() }
}, 60000)

test('still handles plain-text messages and serves bundles after console output', async () => {
  const socket = await connect('ios')
  try {
    socket.send(JSON.stringify({ level: 'debug', message: 'before ready' }))
    socket.send('ready:app')
    socket.send(JSON.stringify({ level: 'debug', message: 'after ready' }))
    await waitFor('[JS ios] debug: after ready')
    const response = await fetch(`${url}/app.js?platform=ios`)
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('consoleLogTest')
    expect(server.exitCode).toBeNull()
  } finally { socket.close() }
}, 60000)
