import { serve, type ServerWebSocket } from 'bun'
import type { BundleError, Plugin } from 'rolldown'
import { dev, type DevEngine } from 'rolldown/experimental'
import launchEditor from 'launch-editor'
import { devServerDefine } from './buildOptions'
import { bundle as bundleOnce, bundleDevClient, type BundleOptions } from './bundle'
import { clientRuntime } from './clientRuntime'
import { inlinePlatform, type BundlePlatform } from './inlinePlatform'
import { missingCrypto } from './missingCrypto'
import { nativeAssets, type DevServerAssets } from './nativeAssets'
import { optimizeNitroReexports } from './optimizeNitroReexports'
import { appPlugins, parsePluginEntries, type AppPlugins } from './plugins'
import { publicEnvWrites } from './publicEnvWrites'
import { reactCompiler } from './reactCompiler'
import { resolveOptions } from './resolveOptions'
import { devServerPort } from './config'
import { envDefines } from './env'
import type { BuildError, ConsoleLog, Connected, DevMenuCommand, Update, WidgetPreviewCommand, WidgetsUpdated } from './protocol'
import { startTerminal } from './terminal'
import { refreshPlugin } from './refreshPlugin'
import { shareMemoCache } from './shareMemoCache'
import { watch } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { SourceMaps } from './sourceMaps'
import { widgetSources } from './widgetSources'

type BundleState = { code: string | Promise<BuildError>; clients: Map<string, ServerWebSocket<Client>> }
type PlatformBundle = BundleState & { engine: Promise<DevEngine> }
type Client = { id: string; platform: BundlePlatform; bundle: PlatformBundle; ready: boolean; updates: Update[] }

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    'ios-project': { type: 'string' }, 'ios-scheme': { type: 'string' }, 'react-compiler': { type: 'string' },
    root: { type: 'string' }, plugins: { type: 'string' }, 'env-file': { type: 'string' },
    'widgets-entry': { type: 'string' }, 'widgets-directory': { type: 'string' }, 'widgets-options': { type: 'string' },
    'widgets-scheme': { type: 'string' },
  },
})
const [entry] = positionals
const iosProject = values['ios-project']
const iosScheme = values['ios-scheme']
const reactCompilerSetting = values['react-compiler']
const root = values.root
const pluginsSetting = values.plugins
const envFile = values['env-file']
if (entry === undefined || iosProject === undefined || iosScheme === undefined || reactCompilerSetting === undefined || root === undefined || pluginsSetting === undefined) {
  throw new Error('Start the dev server with nitro-ui start.')
}
let reactTransform: Plugin
if (reactCompilerSetting === 'true') {
  // Run the React Compiler and Fast Refresh in one Oxc pass so JSX is only transformed once.
  reactTransform = reactCompiler({ development: true, refresh: true })
} else {
  reactTransform = refreshPlugin
}
const plugins: AppPlugins = { root: root, entries: parsePluginEntries(pluginsSetting) }
// The app's root, not the entry's grandparent: app.json can put a custom entry anywhere below it.
const project = resolve(root)
const sourceMaps = new SourceMaps(project)
const assets: DevServerAssets = { images: new Map(), fonts: new Map() }
// Each platform gets its own bundle, so `Platform.select` keeps only that platform's value.
const bundles = new Map<BundlePlatform, PlatformBundle>()
const fullReload: Update = { type: 'FullReload' }

// Queue patches until the client has finished loading its first bundle.
function sendUpdate(socket: ServerWebSocket<Client>, update: Update) {
  if (socket.data.ready === true) {
    const payload = JSON.stringify(update)
    socket.send(payload)
  } else socket.data.updates.push(update)
}

function broadcast(bundle: BundleState, update: Update) {
  for (const socket of bundle.clients.values()) sendUpdate(socket, update)
}

const startEngine = async (platform: BundlePlatform, bundle: BundleState) => {
  const engine = await dev({
    input: entry,
    plugins: [
      clientRuntime, appPlugins(plugins, platform, 'development'), missingCrypto(project), publicEnvWrites(), widgetSources(),
      inlinePlatform(platform), nativeAssets(entry, { devServer: assets }), optimizeNitroReexports(), reactTransform, shareMemoCache(),
    ],
    platform: 'neutral',
    resolve: resolveOptions(platform),
    onLog(level, log, handler) {
      // Rolldown would otherwise turn it into a missing global at runtime.
      handler(log.code === 'UNRESOLVED_IMPORT' ? 'error' : level, log)
    },
    transform: {
      // Read once at startup. Restart the dev server after editing a .env file.
      define: { ...envDefines(entry, 'development', envFile), ...devServerDefine },
      jsx: { runtime: 'automatic', development: true },
    },
    preserveEntrySignatures: false,
    experimental: {
      devMode: {
        // The app loads our separate dev client before this bundle.
        implement: '',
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
        bundle.code = failure
        broadcast(bundle, await failure)
        return console.error(result)
      }
      const recovering = typeof bundle.code !== 'string'
      const chunk = result.output[0]
      if (chunk?.map == null) throw new Error('App bundle has no source map.')
      bundle.code = sourceMaps.add(chunk.code, chunk.map)
      // A failed first build needs a full bundle before HMR can work.
      if (recovering === true) broadcast(bundle, fullReload)
    },
    async onHmrUpdates(result) {
      if (result instanceof Error) {
        broadcast(bundle, await buildFailure(result))
        return console.error(result)
      }
      if (result.updates.some(({ update }) => update.type !== 'Noop') === true) console.log('Update ready.')
      for (const { clientId, update } of result.updates) {
        const socket = bundle.clients.get(clientId)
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
  return engine
}

// Starts a platform's engine when its first device connects.
function platformBundle(platform: BundlePlatform) {
  const existing = bundles.get(platform)
  if (existing !== undefined) return existing
  const state: BundleState = { code: '', clients: new Map() }
  const bundle = Object.assign(state, { engine: startEngine(platform, state) })
  bundles.set(platform, bundle)
  return bundle
}

function requestPlatform(url: URL) {
  const platform = url.searchParams.get('platform')
  if (platform === 'ios' || platform === 'android') return platform
  return undefined
}

// Widgets hot reload: the server rebuilds the extension's bundle when a widget file changes, and tells the
// app, which downloads it into the App Group. Debug builds of the extension prefer that copy.
// The dev menu's fullscreen Widget Preview sheet also loads all `*.widget.tsx` files on demand from `/widgets-preview.js`.
const widgetsEntry = values['widgets-entry']
const widgetsDirectory = values['widgets-directory']
const widgetsOptionsSetting = values['widgets-options']
const widgetsScheme = values['widgets-scheme']
let widgetsVersion = 0
let widgetsCode: Promise<string | undefined> = Promise.resolve(undefined)
type WidgetPreviewBundleResult = { code: string } | { error: string }
const widgetPreviewBundles = new Map<BundlePlatform, Promise<WidgetPreviewBundleResult>>()

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && Array.isArray(value) === false
}

function isPluginEntry(value: unknown): value is string | [string, unknown] {
  if (typeof value === 'string') return true
  return Array.isArray(value) && value.length === 2 && typeof value[0] === 'string'
}

function widgetsOptions(): BundleOptions {
  if (widgetsOptionsSetting === undefined) return { envFile: envFile }
  const parsed: unknown = JSON.parse(widgetsOptionsSetting)
  if (isRecord(parsed) === false) throw new Error('--widgets-options must be a JSON object.')
  const options: BundleOptions = { envFile: envFile }
  if (parsed.target === 'app' || parsed.target === 'widget') options.target = parsed.target
  if (parsed.mode === 'development' || parsed.mode === 'production') options.mode = parsed.mode
  if (parsed.platform === 'ios' || parsed.platform === 'android') options.platform = parsed.platform
  if (typeof parsed.reactCompiler === 'boolean') options.reactCompiler = parsed.reactCompiler
  if (typeof parsed.jsxImportSource === 'string') options.jsxImportSource = parsed.jsxImportSource
  if (typeof parsed.assetCatalog === 'string') options.assetCatalog = parsed.assetCatalog
  if (typeof parsed.androidAssetsDirectory === 'string') options.androidAssetsDirectory = parsed.androidAssetsDirectory
  if (isRecord(parsed.appPlugins) && typeof parsed.appPlugins.root === 'string' && Array.isArray(parsed.appPlugins.entries)) {
    const entries = parsed.appPlugins.entries.filter(isPluginEntry)
    options.appPlugins = { root: parsed.appPlugins.root, entries: entries }
  }
  return options
}

async function buildWidgets(): Promise<string | undefined> {
  if (widgetsEntry === undefined) return undefined
  try {
    const output = await bundleOnce(widgetsEntry, undefined, widgetsOptions())
    return output.output[0]?.code
  } catch (error) {
    console.error('Widgets failed to build:', error)
    console.error('If you added, renamed or removed a widget file, restart nitro-ui start. The widgets entry lists the files found when it started.')
    return undefined
  }
}

async function findPreviewWidgetFiles(directory: string): Promise<string[]> {
  const glob = new Bun.Glob('**/*.widget.tsx')
  const files: string[] = []
  for await (const path of glob.scan({ cwd: directory, absolute: true })) files.push(path)
  return files.sort()
}

async function buildWidgetsPreview(platform: BundlePlatform): Promise<WidgetPreviewBundleResult> {
  if (widgetsDirectory === undefined || widgetsEntry === undefined) {
    return { error: 'This app has no widgets directory configured.' }
  }
  try {
    const files = await findPreviewWidgetFiles(widgetsDirectory)
    const entryId = join(dirname(widgetsEntry), `preview.${platform}.virtual.ts`)
    const imports = files.map((file, index) => `import widget${index} from ${JSON.stringify(file)}`)
    const list = files.map((_, index) => `widget${index}`).join(', ')
    const schemeOption = widgetsScheme === undefined ? '{}' : `{ scheme: ${JSON.stringify(widgetsScheme)} }`
    const entrySource = [
      `import { registerWidgetPreview } from 'nitro-ui-widgets/preview'`,
      ...imports,
      `registerWidgetPreview([${list}], ${schemeOption})`,
    ].join('\n')
    const previewPlugin: Plugin = {
      name: 'nitro-widget-preview-entry',
      resolveId(source) {
        if (source === entryId) return entryId
        // The main app runtime already installs fetch/networking globals.
        if (source === 'nitro-networking/globals') return '\0preview-networking-noop'
        return null
      },
      load(id) {
        if (id === entryId) return entrySource
        if (id === '\0preview-networking-noop') return ''
        return null
      },
    }
    const baseOptions = widgetsOptions()
    const output = await bundleOnce(entryId, undefined, {
      ...baseOptions,
      target: 'widget',
      mode: 'development',
      platform: platform,
      reactCompiler: false,
      jsxImportSource: 'nitro-ui-widgets',
      extraPlugins: [previewPlugin],
      devServerAssets: assets,
    })
    const code = output.output[0]?.code
    if (code === undefined) return { error: 'Widget preview bundle produced no output.' }
    return { code: code }
  } catch (error) {
    console.error('Widget preview failed to build:', error)
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

function getWidgetsPreviewBundle(platform: BundlePlatform): Promise<WidgetPreviewBundleResult> {
  const cached = widgetPreviewBundles.get(platform)
  if (cached !== undefined) return cached
  const build = buildWidgetsPreview(platform)
  widgetPreviewBundles.set(platform, build)
  return build
}

function widgetsUpdated(): WidgetsUpdated {
  return { type: 'WidgetsUpdated', version: widgetsVersion }
}

if (widgetsEntry !== undefined && widgetsDirectory !== undefined) {
  widgetsCode = buildWidgets()
  let pending: ReturnType<typeof setTimeout> | undefined
  watch(widgetsDirectory, { recursive: true }, () => {
    if (pending !== undefined) clearTimeout(pending)
    pending = setTimeout(() => {
      pending = undefined
      widgetPreviewBundles.clear()
      const build = buildWidgets()
      widgetsCode = build
      void build.then((code) => {
        if (widgetsCode !== build) return
        widgetsVersion += 1
        if (code !== undefined) console.log('Widgets updated.')
        const payload = JSON.stringify(widgetsUpdated())
        for (const bundle of bundles.values()) {
          for (const socket of bundle.clients.values()) socket.send(payload)
        }
      })
    }, 100)
  })
}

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
      const platform = requestPlatform(url)
      if (platform === undefined) return new Response('Expected ?platform=ios or ?platform=android', { status: 400 })
      const bundle = platformBundle(platform)
      const engine = await bundle.engine
      const id = crypto.randomUUID()
      await engine.registerClient(id)
      if (server.upgrade(request, { data: { id, platform, bundle, ready: false, updates: [] } }) === true) return
      await engine.removeClient(id)
      return new Response('WebSocket upgrade failed', { status: 400 })
    }
    if (url.pathname.startsWith('/assets/')) {
      const name = url.pathname.slice('/assets/'.length)
      const font = assets.fonts.get(name)
      if (font !== undefined) return new Response(font.data, { headers: { 'Content-Type': `font/${font.format}` } })
      const image = assets.images.get(name)
      if (image === undefined) return new Response(`No image named ${name}`, { status: 404 })
      // The app loads it at scale 1, so the smallest file shows at the right size.
      const variant = image.variants[0]
      if (variant === undefined) throw new Error(`Image ${name} has no files.`)
      const contentType = image.format === 'jpg' ? 'image/jpeg' : `image/${image.format}`
      return new Response(variant.data, { headers: { 'Content-Type': contentType } })
    }

    if (url.pathname === '/widgets.js') {
      const code = await widgetsCode
      if (code === undefined) return new Response('The app has no widgets, or they failed to build.', { status: 404 })
      return new Response(code, {
        headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/javascript' },
      })
    }

    if (url.pathname === '/widgets-preview.js') {
      if (widgetsDirectory === undefined) return new Response('The app has no widgets.', { status: 404 })
      const platform = requestPlatform(url)
      if (platform === undefined) return new Response('Expected ?platform=ios or ?platform=android', { status: 400 })
      const result = await getWidgetsPreviewBundle(platform)
      if ('error' in result) return Response.json({ error: result.error }, { status: 500 })
      return new Response(result.code, {
        headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/javascript' },
      })
    }

    if (url.pathname === '/client.js') {
      return new Response(clientCode, {
        headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/javascript' },
      })
    }
    if (url.pathname === '/app.js') {
      const platform = requestPlatform(url)
      if (platform === undefined) return new Response('Expected ?platform=ios or ?platform=android', { status: 400 })
      const bundle = platformBundle(platform)
      const engine = await bundle.engine
      // A failed hot update keeps the last good bundle, so build again to report the error.
      const state = await engine.getBundleState()
      if (state.lastErrorStage === 'Hmr') engine.triggerFullBuild()
      // Generate the latest full bundle if HMR left the last output stale.
      await engine.ensureLatestBuildOutput()
      const code = bundle.code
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
      socket.data.bundle.clients.set(socket.data.id, socket)
      const connected: Connected = { type: 'Connected', clientId: socket.data.id }
      const payload = JSON.stringify(connected)
      socket.send(payload)
      // A freshly launched app installs the current widgets too.
      if (widgetsEntry !== undefined) socket.send(JSON.stringify(widgetsUpdated()))
    },
    async message(socket, message) {
      // Console output arrives as JSON. The other messages are plain text.
      if (typeof message === 'string' && message.startsWith('{')) {
        const log: ConsoleLog = JSON.parse(message)
        return console.log(`[JS ${socket.data.platform}] ${log.level}: ${log.message}`)
      }
      const bundle = socket.data.bundle
      const engine = await bundle.engine
      if (message === 'ready:app' || message === 'ready:empty') {
        if (message === 'ready:app' && typeof bundle.code === 'string') await engine.notifyPayloadDelivered('app.js')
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
      const bundle = socket.data.bundle
      bundle.clients.delete(socket.data.id)
      const engine = await bundle.engine
      await engine.removeClient(socket.data.id)
    },
  },
})

const advertisement = process.platform === 'darwin'
  ? Bun.spawn(['dns-sd', '-R', basename(project), '_nitroui._tcp', 'local.', String(devServerPort)], {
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
  for (const bundle of bundles.values()) broadcast(bundle, fullReload)
}

startTerminal(project, { project: iosProject, scheme: iosScheme }, {
  reload,
  toggleDevMenu() {
    const command: DevMenuCommand = { type: 'ToggleDevMenu' }
    const payload = JSON.stringify(command)
    // Menu commands do not wait for the first app bundle or advance HMR.
    for (const bundle of bundles.values()) {
      for (const socket of bundle.clients.values()) socket.send(payload)
    }
  },
  openWidgetPreview: widgetsDirectory === undefined ? undefined : () => {
    const command: WidgetPreviewCommand = { type: 'OpenWidgetPreview' }
    const payload = JSON.stringify(command)
    for (const bundle of bundles.values()) {
      for (const socket of bundle.clients.values()) socket.send(payload)
    }
  },
  async close() {
    advertisement?.kill()
    await server.stop(true)
    for (const bundle of bundles.values()) {
      const engine = await bundle.engine
      await engine.close()
    }
  },
})
