import { DebuggerHub } from './packages/bundler/src/debugger/hub'
import { connectDebuggerTool } from './packages/bundler/src/debugger/index'
import { MAX_JSON_MESSAGE_BYTES } from './packages/bundler/src/debugger/constants'

const hub = new DebuggerHub()
const server = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch: (req, server) => hub.upgrade(req, server),
  websocket: { ...DebuggerHub.serverOptions, ...hub.websocket, idleTimeout: 0 },
})
const address = 'ws://127.0.0.1:' + server.port + '/debugger/'
const hello = {
  protocol: 1, link: 1, connectionId: '1', processId: '1234',
  identity: { platform: 'ios', appId: 'app', stableId: 'sim', name: 'example', model: 'test', osVersion: '1', pid: 99 },
  domains: [{ name: 'Cache', version: 1 }],
}
const app = await connectDebuggerTool(address + 'device')
const greeting = JSON.stringify({ method: 'Device.hello', params: hello })
await app.write(greeting)
const limit = MAX_JSON_MESSAGE_BYTES
const sizes = new Map([
  ['Cache.small', 100],
  ['Cache.justFits', limit - 52],
  ['Cache.nearLimit', limit - 1],
  ['Cache.overLimit', limit + 1],
])
app.onData((text) => {
  const { id, method } = JSON.parse(text)
  const length = sizes.get(method) ?? 50
  const overhead = JSON.stringify({ id: id, result: '' }).length
  const result = 'x'.repeat(length - overhead)
  const reply = JSON.stringify({ id: id, result: result })
  void app.write(reply)
})
try {
  for (const [method, size] of sizes) {
    const cmd = [process.execPath, 'packages/nitro-ui-cli/src/cli.ts', 'debug', 'call', method, '--timeout', '2', '--url', address + 'tool']
    const cli = Bun.spawn(cmd, { stdout: 'pipe', stderr: 'pipe' })
    const stdout = cli.stdout.text()
    const stderr = cli.stderr.text()
    const [code, output, error] = await Promise.all([cli.exited, stdout, stderr])
    const expected = size > limit ? 4 : 0
    if (code !== expected) process.exitCode = 1
    const reason = error.trim()
    console.log(method, size, 'exit', code, 'expected', expected, 'returned bytes', output.length, reason)
  }
} finally {
  await app.close()
  hub.stop()
  await server.stop(true)
}
