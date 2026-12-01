import './refresh'
import { DevErrors, DevLoadingView, DevMenu, DevToast } from 'react-nitro-dev'
import type { Connected, DevMenuCommand, Update } from '../protocol'
import { describeError } from 'react-nitro-runtime/internal'
import { installErrors } from '../client/errors'
import { createHMRWith } from '../client/hmrCore'
import { performReactRefresh, refreshBoundary } from '../client/refreshRuntime'

const serverURL = location.origin
const applyUpdate = createHMRWith('pending', { refreshBoundary: refreshBoundary, performReactRefresh: performReactRefresh })
let sequence = 0
let reloading = false
let everConnected = false

installErrors(serverURL)
DevErrors.setOnReload(reload)

function errorMessage(value: unknown, fallback: string): string {
  return value instanceof Error ? describeError(value) : value === undefined ? fallback : String(value)
}

// Browsers report this when resize observers change layout again within a frame; it is benign and they retry.
const resizeObserverLoop = /^ResizeObserver loop (completed with undelivered notifications|limit exceeded)/

// Classic scripts run while the document is loading, so an error then comes from evaluating the app bundle.
window.addEventListener('error', (event) => {
  if (resizeObserverLoop.test(event.message)) return
  const location = event.filename === '' ? '' : `\n    at ${event.filename}:${event.lineno}:${event.colno}`
  DevErrors.show(errorMessage(event.error ?? undefined, `${event.message}${location}`), document.readyState === 'loading' ? 'Bundle Error' : 'Uncaught Error')
})

window.addEventListener('unhandledrejection', (event) => {
  DevErrors.show(errorMessage(event.reason, 'undefined'), 'Unhandled Promise Rejection')
})

function reload(): void {
  if (reloading) return
  reloading = true
  DevLoadingView.showReload()
  location.reload()
}

function isMessage(value: unknown): value is Update | Connected | DevMenuCommand {
  if (typeof value !== 'object' || value === null || 'type' in value === false) return false
  const type: unknown = value.type
  return type === 'Connected' || type === 'ToggleDevMenu' || type === 'BuildError' || type === 'FullReload' || type === 'Patch'
}

function parseMessage(data: string): Update | Connected | DevMenuCommand | undefined {
  const value: unknown = JSON.parse(data)
  return isMessage(value) ? value : undefined
}

function connect(): void {
  const socket = new WebSocket(`${serverURL.replace(/^http/, 'ws')}/hmr?platform=web`)

  function handle(update: Update): void {
    if (update.type === 'BuildError') {
      DevErrors.showBuildError(update.title, update.message)
      return
    }
    DevErrors.hideBuildError()
    if (update.type === 'FullReload' || update.seq !== sequence + 1) {
      reload()
      return
    }
    DevLoadingView.showRefresh()
    DevErrors.hide()
    try {
      if (applyUpdate(update) === false) {
        reload()
        return
      }
      sequence = update.seq
      socket.send(update.filename)
      DevLoadingView.hide()
    } catch (error) {
      console.error(error)
      reload()
    }
  }

  socket.addEventListener('message', (event) => {
    if (reloading) return
    const data: unknown = event.data
    if (typeof data !== 'string') return
    const message = parseMessage(data)
    if (message === undefined) return
    if (message.type === 'ToggleDevMenu') {
      DevMenu.toggle()
      return
    }
    if (message.type === 'Connected') {
      if (everConnected) {
        reload()
        return
      }
      everConnected = true
      DevMenu.setConnected(true)
      DevToast.hide()
      globalThis.__rolldown_runtime__.clientId = message.clientId
      socket.send('ready:app')
      return
    }
    handle(message)
  })

  socket.addEventListener('close', () => {
    if (reloading) return
    DevMenu.setConnected(false)
    if (everConnected) DevToast.show('Bundler disconnected', 'wifi.slash', reload)
    setTimeout(connect, 1000)
  })
}

window.addEventListener('keydown', (event) => {
  if (event.key === 'd' && (event.metaKey || event.ctrlKey) && event.shiftKey) {
    event.preventDefault()
    DevMenu.toggle()
  }
})

connect()
