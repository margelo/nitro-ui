import { serve, type ServerWebSocket } from 'bun'
import { dev } from 'rolldown/experimental'
import { bundleDevClient } from './bundle'
import { nativeAssets } from './nativeAssets'
import { devServerPort } from './config'
import { basename, dirname, resolve } from 'node:path'
import { refreshPlugin } from './refreshPlugin'
import type { Connected, Update } from './protocol'
import { startTerminal } from './terminal'

type Client = { id: string; ready: boolean; updates: Update[] }

const entry = process.argv[2]
if (!entry) throw new Error('Expected an app entry.')
const project = dirname(dirname(resolve(entry)))
const clients = new Map<string, ServerWebSocket<Client>>()
let code: string | undefined
const fullReload: Update = { type: 'FullReload' }

function sendUpdate(socket: ServerWebSocket<Client>, update: Update) {
  if (socket.data.ready === true) {
    const payload = JSON.stringify(update)
    socket.send(payload)
  } else socket.data.updates.push(update)
}

function reload() {
  for (const socket of clients.values()) sendUpdate(socket, fullReload)
}

const engine = await dev({
  input: entry,
  plugins: [nativeAssets(entry, {}), refreshPlugin],
  platform: 'neutral',
  resolve: {
    mainFields: ['module', 'main'],
  },
  onLog(level, log, handler) {
    // Rolldown would otherwise turn it into a missing global at runtime.
    handler(log.code === 'UNRESOLVED_IMPORT' ? 'error' : level, log)
  },
  transform: { define: { __DEV__: 'true', 'process.env.NODE_ENV': '"development"' } },
  preserveEntrySignatures: false,
  experimental: {
    devMode: {
      // The app loads our separate dev client before this bundle.
      implement: '',
      // That client provides the runtime, so Rolldown must not add another copy.
      skipCommonRuntimeInjection: true,
      // The app requests one full bundle and has no lazy-module endpoint.
      lazy: false,
    },
  },
}, {
  file: 'app.js',
  // Hermes evaluates this file as one script, with no module loader.
  // Rolldown only adds the module graph that HMR walks to ESM bundles.
  format: 'esm',
  codeSplitting: false,
}, {
  watch: { skipWrite: true },
  onOutput(result) {
    if (result instanceof Error) {
      code = undefined
      return console.error(result)
    }
    const recovering = code === undefined
    code = result.output[0].code
    if (recovering === true) reload()
  },
  onHmrUpdates(result) {
    if (result instanceof Error) return console.error(result)
    for (const { clientId, update } of result.updates) {
      const socket = clients.get(clientId)
      if (socket == null || update.type === 'Noop') continue
      if (update.type === 'Patch') {
        const { sourcemap, sourcemapFilename, ...patch } = update
        sendUpdate(socket, patch)
      } else {
        sendUpdate(socket, update)
      }
    }
  },
})
// Rolldown's run() starts the engine and returns while watching continues.
await engine.run()
const clientBundle = await bundleDevClient()
const clientCode = clientBundle.output[0]?.code
if (clientCode === undefined) throw new Error('Dev client bundle is empty.')

const server = serve<Client>({
  port: devServerPort,
  async fetch(request, server) {
    const url = new URL(request.url)
    if (url.pathname === '/hmr') {
      const id = crypto.randomUUID()
      await engine.registerClient(id)
      if (server.upgrade(request, { data: { id, ready: false, updates: [] } })) return
      await engine.removeClient(id)
      return new Response('WebSocket upgrade failed', { status: 400 })
    }
    if (url.pathname === '/client.js') {
      return new Response(clientCode, {
        headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/javascript' },
      })
    }
    if (url.pathname === '/app.js') {
      // Generate the latest full bundle if HMR left the last output stale.
      await engine.ensureLatestBuildOutput()
      if (code == null) return Response.json({ type: 'BuildError', title: 'Build Error', message: 'Bundle build failed' }, { status: 500 })
      return new Response(code, {
        headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/javascript' },
      })
    }
    return new Response('Not found', { status: 404 })
  },
  websocket: {
    idleTimeout: 0,
    open(socket) {
      clients.set(socket.data.id, socket)
      const connected: Connected = { type: 'Connected', clientId: socket.data.id }
      const payload = JSON.stringify(connected)
      socket.send(payload)
    },
    async message(socket, message) {
      if (message === 'ready:app' || message === 'ready:empty') {
        if (message === 'ready:app' && typeof code === 'string') await engine.notifyPayloadDelivered('app.js')
        socket.data.ready = true
        for (const update of socket.data.updates) {
          const payload = JSON.stringify(update)
          socket.send(payload)
        }
        socket.data.updates = []
      } else {
        await engine.notifyPayloadDelivered(message.toString())
      }
    },
    async close(socket) {
      clients.delete(socket.data.id)
      await engine.removeClient(socket.data.id)
    },
  },
})
const advertisement = process.platform === 'darwin'
  ? Bun.spawn(['dns-sd', '-R', basename(project), '_reactnitro._tcp', 'local.', String(devServerPort)], {
    stdout: 'ignore', stderr: 'ignore',
  })
  : undefined
process.on('exit', () => advertisement?.kill())

startTerminal(entry, reload, async () => {
  advertisement?.kill()
  await server.stop(true)
  await engine.close()
})
