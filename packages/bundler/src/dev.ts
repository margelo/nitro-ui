import { serve, type ServerWebSocket } from 'bun'
import type { BundleError, Plugin } from 'rolldown'
import { dev } from 'rolldown/experimental'
import launchEditor from 'launch-editor'
import { bundleDevClient } from './bundle'
import { nativeAssets, type DevServerAssets } from './nativeAssets'
import { devServerPort } from './config'
import type { BuildError, Connected, DevMenuCommand, Update } from './protocol'
import { startTerminal } from './terminal'
import { refreshPlugin } from './refreshPlugin'
import { basename, dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { SourceMaps } from './sourceMaps'

type Client = { id: string; ready: boolean; updates: Update[] }

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { 'ios-project': { type: 'string' }, 'ios-scheme': { type: 'string' } },
})
const [entry] = positionals
const iosProject = values['ios-project']
const iosScheme = values['ios-scheme']
if (entry === undefined || iosProject === undefined || iosScheme === undefined) {
  throw new Error('Start the dev server with react-nitro start.')
}
const project = dirname(dirname(resolve(entry)))
const sourceMaps = new SourceMaps(project)
const assets: DevServerAssets = { images: new Map() }
let code: string | Promise<BuildError> = ''
const clients = new Map<string, ServerWebSocket<Client>>()
const fullReload: Update = { type: 'FullReload' }

// Queue patches until the client has finished loading its first bundle.
function sendUpdate(socket: ServerWebSocket<Client>, update: Update) {
  if (socket.data.ready === true) {
    const payload = JSON.stringify(update)
    socket.send(payload)
  } else socket.data.updates.push(update)
}

function broadcast(update: Update) {
  for (const socket of clients.values()) sendUpdate(socket, update)
}

// The dev client installs the runtime before app.js runs, so a second copy would replace its console.
const clientRuntime: Plugin = {
  name: 'client-runtime',
  resolveId(source) {
    return source === 'react-nitro-runtime' ? '\0client-runtime' : null
  },
  load(id) {
    return id === '\0client-runtime' ? '' : null
  },
}

const engine = await dev({
  input: entry,
  plugins: [clientRuntime, nativeAssets(entry, { devServer: assets }), refreshPlugin],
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
  sourcemap: 'hidden',
  // Hermes evaluates this file as one script, with no module loader.
  // Rolldown only adds the module graph that HMR walks to ESM bundles.
  format: 'esm',
  codeSplitting: false,
}, {
  watch: { skipWrite: true },
  async onOutput(result) {
    if (result instanceof Error) {
      // Rolldown doesn't wait for this callback, so /app.js must see the failure before it is formatted.
      const failure = buildFailure(result)
      code = failure
      broadcast(await failure)
      return console.error(result)
    }
    const recovering = typeof code !== 'string'
    const chunk = result.output[0]
    if (chunk?.map == null) throw new Error('App bundle has no source map.')
    code = sourceMaps.add(chunk.code, chunk.map)
    // A failed first build needs a full bundle before HMR can work.
    if (recovering === true) reload()
  },
  async onHmrUpdates(result) {
    if (result instanceof Error) {
      broadcast(await buildFailure(result))
      return console.error(result)
    }
    if (result.updates.some(({ update }) => update.type !== 'Noop') === true) console.log('Update ready.')
    for (const { clientId, update } of result.updates) {
      const socket = clients.get(clientId)
      if (socket != null && update.type !== 'Noop') {
        if (update.type === 'Patch') {
          const { sourcemap, sourcemapFilename, ...patch } = update
          if (sourcemap == null) throw new Error('HMR patch has no source map.')
          sendUpdate(socket, { ...patch, code: sourceMaps.add(patch.code, sourcemap) })
        } else sendUpdate(socket, update)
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

    if (url.pathname === '/symbolicate' && request.method === 'POST') {
      return Response.json(await sourceMaps.symbolicate(await request.text()))
    }

    if (url.pathname === '/open-in-editor' && request.method === 'POST') {
      if (request.headers.get('content-type') !== 'application/json') return new Response('Expected JSON', { status: 415 })
      const body = await request.json()
      const location = body instanceof Object && 'location' in body ? body.location : undefined
      const file = typeof location === 'string' ? sourceMaps.editorFile(location) : undefined
      if (file == null) return new Response('Unknown source location', { status: 404 })
      launchEditor(file)
      return new Response(null, { status: 204 })
    }

    if (url.pathname === '/hmr') {
      const id = crypto.randomUUID()
      await engine.registerClient(id)
      if (server.upgrade(request, { data: { id, ready: false, updates: [] } }) === true) return
      await engine.removeClient(id)
      return new Response('WebSocket upgrade failed', { status: 400 })
    }
    if (url.pathname.startsWith('/assets/')) {
      const name = url.pathname.slice('/assets/'.length)
      const image = assets.images.get(name)
      if (image === undefined) return new Response(`No image named ${name}`, { status: 404 })
      // The app loads it at scale 1, so the smallest file shows at the right size.
      const variant = image.variants[0]
      if (variant === undefined) throw new Error(`Image ${name} has no files.`)
      const contentType = image.format === 'png' ? 'image/png' : 'image/jpeg'
      return new Response(variant.data, { headers: { 'Content-Type': contentType } })
    }

    if (url.pathname === '/client.js') {
      return new Response(clientCode, {
        headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/javascript' },
      })
    }
    if (url.pathname === '/app.js') {
      // A failed hot update keeps the last good bundle, so build again to report the error.
      const state = await engine.getBundleState()
      if (state.lastErrorStage === 'Hmr') engine.triggerFullBuild()
      // Generate the latest full bundle if HMR left the last output stale.
      await engine.ensureLatestBuildOutput()
      if (typeof code !== 'string') return Response.json(await code, { status: 500 })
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

// React Native calls parse failures syntax errors. The refresh plugin reports them as plugin errors.
async function buildFailure(error: BundleError): Promise<BuildError> {
  const syntax = error.errors?.some(({ code, pluginCode }) => code === 'PARSE_ERROR' || pluginCode === 'PARSE_ERROR')
  const title = syntax === true ? 'Syntax Error' : 'Build Error'
  return { type: 'BuildError', title, message: await sourceMaps.buildError(error) }
}

function reload() {
  broadcast(fullReload)
}

startTerminal(entry, { project: iosProject, scheme: iosScheme }, {
  reload,
  toggleDevMenu() {
    const command: DevMenuCommand = { type: 'ToggleDevMenu' }
    const payload = JSON.stringify(command)
    // Menu commands do not wait for the first app bundle or advance HMR.
    for (const socket of clients.values()) socket.send(payload)
  },
  async close() {
    advertisement?.kill()
    await server.stop(true)
    await engine.close()
  },
})
