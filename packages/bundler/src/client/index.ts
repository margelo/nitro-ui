import 'nitro-ui-runtime'
import { Platform } from 'nitro-ui-core'
import { DevBundles, DevErrors, DevLoadingView, DevMenu, DevToast } from 'nitro-ui-dev'
import { WebSocket } from 'nitro-networking'
import { Application } from 'nitro-ui-renderer/hybrids'
import { addConsoleOutputListener } from 'nitro-ui-runtime/internal'
import type { ConsoleLog, Connected, DevMenuCommand, Update, WidgetPreviewCommand, WidgetsUpdated } from '../protocol'
import { installErrors } from './errors'
import { createHMR } from './hmr'

const loadingView = DevLoadingView
const bundles = DevBundles
const toast = DevToast
const errors = DevErrors
const menu = DevMenu
const serverURL = bundles.getServerURL()
const applyUpdate = createHMR('pending')
let sequence = 0
let reloading = false
let rendering = true
let disconnectedShown = false
let connected = false
let launcherOpen = false
// The current server's messages wait while the user picks another server, so they can't cover or close the picker.
let switchingServer = false
let resumeServer: () => void
let disconnectServer: (() => void) | undefined
let reconnectTimer: ReturnType<typeof setTimeout> | undefined
let logSocket: WebSocket
let logs = Promise.resolve()
let latestWidgetsVersion: number | undefined
let loadedWidgetsPreviewVersion: number | undefined
let loadingWidgetPreview: Promise<boolean> | undefined
const disposeErrors = installErrors(serverURL)

// Copies console output to the dev server terminal, in order.
addConsoleOutputListener((level, message) => {
  const log: ConsoleLog = { level: level, message: message }
  const payload = JSON.stringify(log)
  const socket = logSocket
  // A closed socket rejects the send. The line is still in the device log.
  logs = logs.then(() => socket.send(payload)).catch(() => {})
})

function cleanup() {
  disposeErrors()
  errors.setOnReload(undefined)
  menu.setOnSwitchServer(undefined)
  menu.setOnOpenWidgetPreview(undefined)
  menu.setConnected(false)
  menu.hide()
  globalThis.__nitroUIWidgetPreviewClose?.()
  hideLauncher()
  toast.hide()
  disconnectServer?.()
}

// React Refresh installs this hook before the app registers its renderer.
const hook = globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__
const onCommitFiberRoot = hook.onCommitFiberRoot
hook.onCommitFiberRoot = (...args) => {
  if (rendering) {
    rendering = false
    loadingView.hide()
  }
  onCommitFiberRoot.apply(hook, args)
}

function reload() {
  bundles.openAfterRestart(serverURL, false)
  restart()
}

function restart() {
  if (reloading) return
  reloading = true
  if (reconnectTimer !== undefined) clearTimeout(reconnectTimer)
  cleanup()
  loadingView.showReload()
  Application.reloadRuntime()
}

function open(url: string, useSavedBundle: boolean) {
  bundles.openAfterRestart(url, useSavedBundle)
  restart()
}

function showLauncher() {
  menu.hide()
  launcherOpen = true
  disconnectedShown = false
  bundles.showLauncher(open, bundles.hasAppBundle() ? () => {
    launcherOpen = false
    switchingServer = false
    resumeServer()
    showDisconnected()
  } : undefined)
}

function hideLauncher() {
  launcherOpen = false
  bundles.hideLauncher()
}

// nitro-ui-widgets installs the hook when the app imports it, which may be after this message arrives.
function installWidgets(url: string) {
  globalThis.__nitroUIWidgetsDevBundle = url
  globalThis.__nitroUIWidgetsInstallDevBundle?.(url)
}

async function loadWidgetPreviewBundle(version: number): Promise<boolean> {
  if (loadingWidgetPreview !== undefined) return await loadingWidgetPreview
  const run = (async (): Promise<boolean> => {
    try {
      const response = await fetch(`${serverURL}/widgets-preview.js?platform=${Platform.OS}&version=${version}`)
      if (response.ok === false) {
        const text = await response.text()
        let detail = text
        try {
          const parsed: unknown = JSON.parse(text)
          if (typeof parsed === 'object' && parsed !== null && 'error' in parsed && typeof parsed.error === 'string') {
            detail = parsed.error
          }
        } catch {
          // Plain text response.
        }
        console.error('Widget preview failed to load:', detail)
        toast.show('Widget preview failed to build', 'wifi.slash')
        return false
      }
      const code = await response.text()
      globalThis.eval(code)
      loadedWidgetsPreviewVersion = version
      return true
    } catch (error) {
      console.error('Widget preview failed to load:', error)
      toast.show('Could not load widget preview', 'wifi.slash')
      return false
    } finally {
      loadingWidgetPreview = undefined
    }
  })()
  loadingWidgetPreview = run
  return await run
}

async function openWidgetPreview(): Promise<void> {
  if (reloading || launcherOpen) return
  menu.hide()
  const version = latestWidgetsVersion ?? 0
  if (loadedWidgetsPreviewVersion !== version || globalThis.__nitroUIWidgetPreviewOpen === undefined) {
    const loaded = await loadWidgetPreviewBundle(version)
    if (loaded === false) return
  }
  globalThis.__nitroUIWidgetPreviewOpen?.()
}

async function toggleWidgetPreview(): Promise<void> {
  if (globalThis.__nitroUIWidgetPreviewIsOpen?.() === true) {
    globalThis.__nitroUIWidgetPreviewClose?.()
    return
  }
  await openWidgetPreview()
}

function connect(reconnecting = false) {
  reconnectTimer = undefined
  const socket = new WebSocket(`${serverURL.replace(/^http/, 'ws')}/hmr?platform=${Platform.OS}`)
  logSocket = socket
  let active = true
  const held: (Update | Connected)[] = []
  disconnectServer = disconnect
  resumeServer = resume
  const listeners = [
    socket.addOnMessageReceivedListener((data) => {
      try { receive(data) } catch (error) { console.error(error) }
    }),
    socket.addOnClosedListener(() => {
      onClosed()
    }),
  ]

  function onClosed() {
    active = false
    listeners.forEach((listener) => listener.remove())
    if (disconnectServer !== disconnect) return
    disconnectServer = undefined
    if (reloading) return
    connected = false
    menu.setConnected(false)
    loadingView.hide()
    if (bundles.hasAppBundle()) {
      if (disconnectedShown === false) showDisconnected()
    } else {
      errors.hideBuildError()
      showLauncher()
    }
    reconnectTimer = setTimeout(() => connect(true), 1000)
  }

  function receive(data: string | ArrayBuffer) {
    if (active === false || reloading) return
    if (typeof data !== 'string') throw new Error('Expected a text dev server update.')
    const update: Update | Connected | DevMenuCommand | WidgetPreviewCommand | WidgetsUpdated = JSON.parse(data)
    if (update.type === 'ToggleDevMenu') return menu.toggle()
    if (update.type === 'OpenWidgetPreview') return void toggleWidgetPreview()
    if (update.type === 'WidgetsUpdated') {
      latestWidgetsVersion = update.version
      menu.setOnOpenWidgetPreview(() => { void openWidgetPreview() })
      installWidgets(`${serverURL}/widgets.js?version=${update.version}`)
      if (globalThis.__nitroUIWidgetPreviewIsOpen?.() === true) {
        void loadWidgetPreviewBundle(update.version)
      }
      return
    }
    if (switchingServer) return void held.push(update)
    deliver(update)
  }

  function deliver(update: Update | Connected) {
    if (update.type === 'Connected') {
      connected = true
      menu.setConnected(true)
      disconnectedShown = false
      toast.hide()
      if (reconnecting || bundles.isSavedBundle()) return reload()
      globalThis.__rolldown_runtime__.clientId = update.clientId
      socket.send(bundles.hasAppBundle() ? 'ready:app' : 'ready:empty').catch(console.error)
      return
    }
    handle(update)
  }

  function handle(update: Update) {
    if (update.type === 'BuildError') return errors.showBuildError(update.title, update.message)
    errors.hideBuildError()
    if (bundles.hasAppBundle() === false || update.type === 'FullReload' || update.seq !== sequence + 1) {
      return reload()
    }
    loadingView.showRefresh()
    // Errors the old code logged are cleared, so ones the updated code logs again show once.
    errors.hide()
    try {
      if (applyUpdate(update) === false) return reload()
      sequence = update.seq
      socket.send(update.filename).catch(console.error)
      loadingView.hide()
    } catch (error) {
      console.error(error)
      reload()
    }
  }

  function resume() {
    for (const update of held.splice(0)) {
      if (active === false || reloading) return
      try { deliver(update) } catch (error) { console.error(error) }
    }
  }

  function disconnect() {
    active = false
    if (disconnectServer === disconnect) disconnectServer = undefined
    listeners.forEach((listener) => listener.remove())
    socket.close()
  }
}

function showDisconnected() {
  if (connected || launcherOpen || reloading || bundles.hasAppBundle() === false) return
  disconnectedShown = true
  toast.show(bundles.isSavedBundle() ? 'Cached bundle · Offline' : 'Bundler disconnected', 'wifi.slash', showLauncher)
}

errors.setOnReload(reload)
menu.setOnSwitchServer(() => {
  errors.hide()
  switchingServer = true
  showLauncher()
})
connect()
