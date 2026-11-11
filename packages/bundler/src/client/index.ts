import 'react-nitro-runtime'
import { DevBundles } from 'react-nitro-dev'
import type { DevErrors } from 'react-nitro-dev'
import { WebSocket } from 'react-nitro-networking'
import { Application } from 'react-nitro-renderer/hybrids'
import type { Connected, Update } from '../protocol'
import { installErrors } from './errors'
import { createHMR } from './hmr'

const bundles = DevBundles
const errors = NitroModules.createHybridObject<DevErrors>('DevErrors')
const serverURL = bundles.getServerURL()
const applyUpdate = createHMR('pending')
let sequence = 0
let reloading = false
let disconnectServer: (() => void) | undefined
let reconnectTimer: ReturnType<typeof setTimeout> | undefined
const cleanup = new Set<() => void>([
  installErrors(errors, serverURL),
  () => errors.setOnReload(undefined),
  () => bundles.hideLauncher(),
])

function reload() {
  bundles.openAfterRestart(serverURL, false)
  restart()
}

function restart() {
  if (reloading) return
  reloading = true
  if (reconnectTimer !== undefined) clearTimeout(reconnectTimer)
  cleanup.forEach((dispose) => dispose())
  cleanup.clear()
  Application.reloadRuntime()
}

function open(url: string, useSavedBundle: boolean) {
  bundles.openAfterRestart(url, useSavedBundle)
  restart()
}

function connect(reconnecting = false) {
  reconnectTimer = undefined
  const socket = new WebSocket(`${serverURL.replace(/^http/, 'ws')}/hmr`)
  let active = true
  disconnectServer = disconnect
  const listeners = [
    socket.addOnMessageReceivedListener((data) => {
      try { receive(data) } catch (error) { console.error(error) }
    }),
    socket.addOnClosedListener(onClosed),
  ]

  function onClosed() {
    active = false
    cleanup.delete(disconnect)
    listeners.forEach((listener) => listener.remove())
    if (disconnectServer !== disconnect) return
    disconnectServer = undefined
    if (reloading) return
    if (bundles.hasAppBundle() === false) {
      errors.hideBuildError()
      bundles.showLauncher(open)
    }
    reconnectTimer = setTimeout(() => connect(true), 1000)
  }

  function receive(data: string | ArrayBuffer) {
    if (active === false || reloading) return
    if (typeof data !== 'string') throw new Error('Expected a text dev server update.')
    const update: Update | Connected = JSON.parse(data)
    if (update.type === 'Connected') {
      if (reconnecting || bundles.isSavedBundle()) return reload()
      globalThis.__rolldown_runtime__.clientId = update.clientId
      socket.send(bundles.hasAppBundle() ? 'ready:app' : 'ready:empty').catch(console.error)
      return
    }
    if (update.type === 'BuildError') return errors.showBuildError(update.title, update.message)
    errors.hideBuildError()
    if (bundles.hasAppBundle() === false || update.type === 'FullReload' || update.seq !== sequence + 1) {
      return reload()
    }
    try {
      if (applyUpdate(update) === false) return reload()
      sequence = update.seq
      socket.send(update.filename).catch(console.error)
    } catch (error) {
      console.error(error)
      reload()
    }
  }

  function disconnect() {
    active = false
    cleanup.delete(disconnect)
    if (disconnectServer === disconnect) disconnectServer = undefined
    listeners.forEach((listener) => listener.remove())
    socket.close()
  }
  cleanup.add(disconnect)
}

errors.setOnReload(reload)
connect()
