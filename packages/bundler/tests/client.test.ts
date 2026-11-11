import { expect, test } from 'bun:test'
import { runInNewContext } from 'node:vm'

const modules: Record<string, string> = {
  'nitro-modules': 'export const NitroModules = globalThis.clientTest.NitroModules',
  'react-nitro-networking': 'export const Networking = globalThis.clientTest.Networking',
  'react-nitro-renderer/application': 'export const Application = globalThis.clientTest.Application',
  './errors': 'export const installErrors = globalThis.clientTest.installErrors',
  './hmr': 'export const createHMR = globalThis.clientTest.createHMR',
}
const build = await Bun.build({
  entrypoints: [new URL('../src/client/index.ts', import.meta.url).pathname],
  format: 'iife',
  plugins: [{
    name: 'client-test',
    setup(builder) {
      builder.onResolve({ filter: /.*/ }, ({ path }) =>
        path in modules ? { path, namespace: 'client-test' } : undefined,
      )
      builder.onLoad({ filter: /.*/, namespace: 'client-test' }, ({ path }) => ({
        contents: modules[path]!, loader: 'js',
      }))
    },
  }],
})
if (build.success === false) throw new Error(build.logs.join('\n'))
const client = await build.outputs[0]!.text()
const server = 'http://localhost:8081'

function launch({ serverURL = server, saved = false, hasAppBundle = true } = {}) {
  const sockets: ReturnType<typeof createSocket>[] = []
  const timers = new Set<() => void>()
  const ui = {
    launcherOpen: false,
    launcherShows: 0,
    toastShows: 0,
    toast: undefined as { message: string; onPress: () => void } | undefined,
    onOpen: undefined as ((url: string, saved: boolean) => void) | undefined,
    onClose: undefined as (() => void) | undefined,
    reloads: 0,
    pendingServer: undefined as { url: string; saved: boolean } | undefined,
  }
  const toast = {
    show(message: string, _symbol: string, onPress: () => void) {
      ui.toastShows++
      ui.toast = { message, onPress }
    },
    hide() { ui.toast = undefined },
  }
  const bundles = {
    getServerURL: () => serverURL,
    isSavedBundle: () => saved,
    hasAppBundle: () => hasAppBundle,
    showLauncher(onOpen: (url: string, saved: boolean) => void, onClose?: () => void) {
      toast.hide()
      ui.launcherOpen = true
      ui.launcherShows++
      ui.onOpen = onOpen
      ui.onClose = onClose
    },
    hideLauncher() {
      ui.launcherOpen = false
      ui.onOpen = undefined
      ui.onClose = undefined
    },
    openAfterRestart(url: string, saved: boolean) { ui.pendingServer = { url, saved } },
  }
  const hybrids = {
    DevToast: toast,
    DevBundles: bundles,
    DevLoadingView: { showRefresh() {}, showReload() {}, hide() {} },
    DevErrors: { setOnReload() {}, showBuildError() {}, hideBuildError() {} },
  }
  runInNewContext(client, {
    clientTest: {
      NitroModules: { createHybridObject: (name: keyof typeof hybrids) => hybrids[name] },
      Networking: { createWebSocket() { const socket = createSocket(); sockets.push(socket); return socket } },
      Application: { reloadRuntime() { ui.reloads++ } },
      installErrors: () => () => {},
      createHMR: () => () => true,
    },
    __REACT_DEVTOOLS_GLOBAL_HOOK__: { onCommitFiberRoot() {} },
    __rolldown_runtime__: { clientId: '' },
    setTimeout(callback: () => void) { timers.add(callback); return callback },
    clearTimeout(callback: () => void) { timers.delete(callback) },
    console,
  })
  return {
    ui, sockets,
    open(url: string, saved: boolean) { ui.onOpen!(url, saved) },
    closeLauncher() {
      const close = ui.onClose!
      bundles.hideLauncher()
      close()
    },
    retry() {
      expect(timers.size).toBe(1)
      const callback = [...timers][0]!
      timers.delete(callback)
      callback()
    },
  }
}

function createSocket() {
  const messages = new Set<(message: string) => void>()
  const closed = new Set<() => void>()
  return {
    send: async () => {},
    close() {},
    addOnMessageReceivedListener(listener: (message: string) => void) {
      messages.add(listener)
      return { remove() { messages.delete(listener) } }
    },
    addOnClosedListener(listener: () => void) {
      closed.add(listener)
      return { remove() { closed.delete(listener) } }
    },
    fail() { [...closed].forEach((listener) => listener()) },
    connect() { messages.forEach((listener) => listener(JSON.stringify({ type: 'Connected', clientId: 'test' }))) },
  }
}

test('shows the disconnected toast over a running bundle', () => {
  const app = launch()
  app.sockets[0]!.connect()
  app.sockets[0]!.fail()

  expect(app.ui.launcherOpen).toBe(false)
  expect(app.ui.toast?.message).toBe('Bundler disconnected')
})

test('shows the offline toast for a cached bundle', () => {
  const app = launch({ saved: true })
  app.sockets[0]!.fail()

  expect(app.ui.launcherOpen).toBe(false)
  expect(app.ui.toast?.message).toBe('Cached bundle · Offline')
})

test('keeps retry failures out of the dev menu and restores the toast on close', () => {
  const app = launch({ saved: true })
  app.sockets[0]!.fail()
  app.ui.toast!.onPress()
  const shows = app.ui.toastShows
  const launcherShows = app.ui.launcherShows

  for (let attempt = 0; attempt < 3; attempt++) {
    app.retry()
    app.sockets.at(-1)!.fail()
    expect(app.ui.launcherOpen).toBe(true)
    expect(app.ui.toast).toBeUndefined()
  }
  expect(app.ui.toastShows).toBe(shows)
  expect(app.ui.launcherShows).toBe(launcherShows)

  app.closeLauncher()
  expect(app.ui.toast?.message).toBe('Cached bundle · Offline')
})

test('restores the offline toast after switching to another cached bundle', () => {
  const other = 'http://localhost:8082'
  const app = launch({ saved: true })
  app.sockets[0]!.fail()
  app.ui.toast!.onPress()
  app.open(other, true)
  expect(app.ui.reloads).toBe(1)
  expect(app.ui.toast).toBeUndefined()
  expect(app.ui.pendingServer).toEqual({ url: other, saved: true })

  const next = launch({ serverURL: app.ui.pendingServer!.url, saved: app.ui.pendingServer!.saved })
  next.sockets[0]!.fail()
  expect(next.ui.launcherOpen).toBe(false)
  expect(next.ui.toast?.message).toBe('Cached bundle · Offline')
})

test('clears the toast and reloads when the bundler reconnects', () => {
  const app = launch({ saved: true })
  app.sockets[0]!.fail()
  app.ui.toast!.onPress()
  app.retry()
  app.sockets[1]!.connect()

  expect(app.ui.reloads).toBe(1)
  expect(app.ui.pendingServer).toEqual({ url: server, saved: false })
  expect(app.ui.toast).toBeUndefined()
  expect(app.ui.launcherOpen).toBe(false)
})

test('shows only the dev menu when no bundle is available', () => {
  const app = launch({ hasAppBundle: false })
  app.sockets[0]!.fail()
  app.retry()
  app.sockets[1]!.fail()

  expect(app.ui.launcherOpen).toBe(true)
  expect(app.ui.onClose).toBeUndefined()
  expect(app.ui.toast).toBeUndefined()
})
