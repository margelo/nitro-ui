import { serve, type ServerWebSocket } from 'bun'
import { dev } from 'rolldown/experimental'
import { bundleDevClient } from './bundle'
import { nativeAssets } from './nativeAssets'
import type { Connected, FullReload } from './protocol'

type Client = { id: string; ready: boolean; pendingReload: boolean }

const entry = process.argv[2]
if (!entry) throw new Error('Expected an app entry.')
const clients = new Map<string, ServerWebSocket<Client>>()
let code: string | undefined
const fullReload: FullReload = { type: 'FullReload' }
const fullReloadPayload = JSON.stringify(fullReload)

function reload() {
  for (const socket of clients.values()) {
    if (socket.data.ready === true) socket.send(fullReloadPayload)
    else socket.data.pendingReload = true
  }
}

const engine = await dev({
  input: entry,
  plugins: [nativeAssets(entry, {})],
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
  format: 'iife',
  codeSplitting: false,
}, {
  watch: { skipWrite: true },
  onOutput(result) {
    if (result instanceof Error) return console.error(result)
    code = result.output[0].code
    reload()
  },
  onHmrUpdates(result) {
    if (result instanceof Error) return console.error(result)
    if (result.updates.some(({ update }) => update.type !== 'Noop')) reload()
  },
})
// Rolldown's run() starts the engine and returns while watching continues.
await engine.run()
const clientBundle = await bundleDevClient()
const clientCode = clientBundle.output[0]?.code
if (clientCode === undefined) throw new Error('Dev client bundle is empty.')

serve<Client>({
  port: 8081,
  async fetch(request, server) {
    const url = new URL(request.url)
    if (url.pathname === '/hmr') {
      const id = crypto.randomUUID()
      await engine.registerClient(id)
      if (server.upgrade(request, { data: { id, ready: false, pendingReload: false } })) return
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
      if (code == null) return new Response('Bundle build failed', { status: 500 })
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
      if (message === 'ready:app') {
        if (code != null) await engine.notifyPayloadDelivered('app.js')
        socket.data.ready = true
        if (socket.data.pendingReload === true) socket.send(fullReloadPayload)
        socket.data.pendingReload = false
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
console.log('React Nitro dev server listening on http://localhost:8081')
