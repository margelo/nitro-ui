import { browser, HybridObject, registerHybridClass, reportUIError, webHostConfig, type StaticMembers } from 'nitro-ui-web'
import type { DevBundles } from '../src/specs/DevBundles.nitro'
import type { DevErrors } from '../src/specs/DevErrors.nitro'
import type { DevLoadingView } from '../src/specs/DevLoadingView.nitro'
import type { DevMenu } from '../src/specs/DevMenu.nitro'
import type { DevToast } from '../src/specs/DevToast.nitro'

const reopenKey = 'nitro-ui.dev.openAfterRestart'

const styles = `
.nitro-dev { position: fixed; z-index: 2147483000; font: 14px/1.4 system-ui, -apple-system, sans-serif; color: #fff; box-sizing: border-box; }
.nitro-dev * { box-sizing: border-box; }
.nitro-dev button { font: inherit; color: inherit; background: rgb(255 255 255 / 0.14); border: 0; border-radius: 8px; padding: 8px 14px; cursor: pointer; }
.nitro-dev button:hover { background: rgb(255 255 255 / 0.22); }
.nitro-dev-panel { background: rgb(28 28 30 / 0.96); border-radius: 14px; box-shadow: 0 10px 40px rgb(0 0 0 / 0.35); }
.nitro-dev-sheet { inset: auto 0 0 0; max-height: 60vh; display: flex; flex-direction: column; border-radius: 14px 14px 0 0; }
.nitro-dev-sheet.full { inset: 0; max-height: none; border-radius: 0; }
.nitro-dev-title { font-weight: 600; padding: 14px 16px 6px; display: flex; gap: 8px; align-items: center; }
.nitro-dev-body { overflow: auto; padding: 0 16px; flex: 1; }
.nitro-dev-report { margin: 8px 0 14px; }
.nitro-dev-report pre { margin: 6px 0 0; white-space: pre-wrap; word-break: break-word; font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; color: rgb(255 255 255 / 0.85); }
.nitro-dev-actions { display: flex; gap: 8px; justify-content: flex-end; padding: 12px 16px calc(12px + env(safe-area-inset-bottom)); }
.nitro-dev-toast { top: calc(10px + env(safe-area-inset-top)); left: 50%; transform: translateX(-50%); padding: 8px 16px; border-radius: 999px; cursor: default; white-space: nowrap; }
.nitro-dev-loading { top: 0; left: 0; right: 0; padding: calc(4px + env(safe-area-inset-top)) 12px 4px; text-align: center; font-size: 12px; background: rgb(0 122 255 / 0.92); }
.nitro-dev-menu { top: 50%; left: 50%; transform: translate(-50%, -50%); min-width: 260px; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
.nitro-dev-menu .nitro-dev-status { padding: 6px 8px; color: rgb(255 255 255 / 0.7); font-size: 12px; }
.nitro-dev-count { background: rgb(255 59 48); border-radius: 999px; padding: 0 7px; font-size: 12px; }
`

let stylesInstalled = false

function overlay(className: string): HTMLDivElement {
  if (stylesInstalled === false) {
    stylesInstalled = true
    const style = document.createElement('style')
    style.dataset.nitro = 'dev'
    style.textContent = styles
    document.head.append(style)
  }
  const element = document.createElement('div')
  element.className = `nitro-dev ${className}`
  document.body.append(element)
  return element
}

function button(label: string, onPress: () => void): HTMLButtonElement {
  const element = document.createElement('button')
  element.type = 'button'
  element.textContent = label
  element.addEventListener('click', () => {
    try {
      onPress()
    } catch (error) {
      reportUIError(error)
    }
  })
  return element
}

function serverURL(): string {
  return webHostConfig().serverURL ?? globalThis.location.origin
}

// A server switch reloads the page, then continues on the chosen server's page.
const reopen = globalThis.sessionStorage.getItem(reopenKey)
if (reopen !== null) {
  globalThis.sessionStorage.removeItem(reopenKey)
  if (reopen !== globalThis.location.origin) globalThis.location.replace(reopen)
}

let launcher: HTMLDivElement | undefined

class WebDevBundles extends HybridObject implements DevBundles {
  static getServerURL() {
    return serverURL()
  }

  static isSavedBundle() {
    return false
  }

  /** The page loads the app bundle itself, after the dev client. */
  static hasAppBundle() {
    return true
  }

  static showLauncher(onOpen: (serverURL: string, useSavedBundle: boolean) => void, onClose?: () => void) {
    WebDevBundles.hideLauncher()
    const panel = overlay('nitro-dev-panel nitro-dev-menu')
    const title = document.createElement('div')
    title.className = 'nitro-dev-title'
    title.textContent = 'Dev server'
    const input = document.createElement('input')
    input.value = serverURL()
    input.style.cssText = 'font:inherit;padding:8px 10px;border-radius:8px;border:0;margin:0 0 4px;'
    panel.append(title, input, button('Open', () => onOpen(input.value.replace(/\/$/, ''), false)))
    if (onClose !== undefined) {
      panel.append(button('Close', () => {
        WebDevBundles.hideLauncher()
        onClose()
      }))
    }
    launcher = panel
  }

  static openAfterRestart(serverURL: string, _useSavedBundle: boolean) {
    globalThis.sessionStorage.setItem(reopenKey, serverURL)
  }

  static hideLauncher() {
    launcher?.remove()
    launcher = undefined
  }
}

interface Report {
  title: string
  message: string
  count: number
}

const reports: Report[] = []
let sheet: HTMLDivElement | undefined
let buildError: { title: string; message: string } | undefined
let onReload: (() => void) | undefined

function renderErrors() {
  if (reports.length === 0 && buildError === undefined) {
    sheet?.remove()
    sheet = undefined
    return
  }
  if (sheet === undefined) sheet = overlay('nitro-dev-panel nitro-dev-sheet')
  sheet.classList.toggle('full', buildError !== undefined)
  sheet.replaceChildren()
  const body = document.createElement('div')
  body.className = 'nitro-dev-body'
  let entries: Report[]
  if (buildError === undefined) {
    entries = reports
  } else {
    entries = [{ title: buildError.title, message: buildError.message, count: 1 }]
  }
  for (const report of entries) {
    const section = document.createElement('div')
    section.className = 'nitro-dev-report'
    const title = document.createElement('div')
    title.className = 'nitro-dev-title'
    title.style.padding = '0'
    title.textContent = report.title
    if (report.count > 1) {
      const count = document.createElement('span')
      count.className = 'nitro-dev-count'
      count.textContent = String(report.count)
      title.append(count)
    }
    const message = document.createElement('pre')
    message.textContent = report.message
    section.append(title, message)
    body.append(section)
  }
  const actions = document.createElement('div')
  actions.className = 'nitro-dev-actions'
  const reload = onReload
  if (reload !== undefined) actions.append(button('Reload', reload))
  if (buildError === undefined) actions.append(button('Dismiss', () => WebDevErrors.hide()))
  sheet.append(body, actions)
}

class WebDevErrors extends HybridObject implements DevErrors {
  static setOnReload(callback?: () => void) {
    onReload = callback
    renderErrors()
  }

  /** The browser resolves stack frames through source maps, so the server isn't needed here. */
  static configure(_serverURL: string) {}

  static show(message: string, title: string) {
    const existing = reports.find((report) => report.message === message && report.title === title)
    if (existing === undefined) {
      reports.push({ title: title, message: message, count: 1 })
    } else {
      existing.count += 1
    }
    renderErrors()
  }

  static hide() {
    reports.length = 0
    renderErrors()
  }

  static showBuildError(title: string, message: string) {
    buildError = { title: title, message: message }
    renderErrors()
  }

  static hideBuildError() {
    buildError = undefined
    renderErrors()
  }
}

let loading: HTMLDivElement | undefined

function showLoading(text: string) {
  if (loading === undefined) loading = overlay('nitro-dev-loading')
  loading.textContent = text
}

class WebDevLoadingView extends HybridObject implements DevLoadingView {
  static showReload() {
    showLoading('Loading from dev server…')
  }

  static showRefresh() {
    showLoading('Refreshing…')
  }

  static hide() {
    const element = loading
    loading = undefined
    if (element === undefined) return
    element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200 }).finished.then(() => element.remove(), () => element.remove())
  }
}

let menu: HTMLDivElement | undefined
let onSwitchServer: (() => void) | undefined
let isConnected = false

class WebDevMenu extends HybridObject implements DevMenu {
  static setOnSwitchServer(callback?: () => void) {
    onSwitchServer = callback
    if (callback === undefined) WebDevMenu.hide()
  }

  static setConnected(connected: boolean) {
    isConnected = connected
  }

  static toggle() {
    if (menu !== undefined) {
      WebDevMenu.hide()
      return
    }
    const panel = overlay('nitro-dev-panel nitro-dev-menu')
    const status = document.createElement('div')
    status.className = 'nitro-dev-status'
    status.textContent = `${serverURL()} · ${isConnected ? 'Connected' : 'Disconnected'}`
    panel.append(status, button('Reload', () => globalThis.location.reload()))
    const switchServer = onSwitchServer
    if (switchServer !== undefined) {
      panel.append(button('Switch server', () => {
        WebDevMenu.hide()
        switchServer()
      }))
    }
    panel.append(button('Close', () => WebDevMenu.hide()))
    menu = panel
  }

  static hide() {
    menu?.remove()
    menu = undefined
  }
}

// Ctrl+M opens the menu, as in the Android emulator. Browsers leave it unbound on every platform.
globalThis.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menu !== undefined) {
    event.preventDefault()
    WebDevMenu.hide()
    return
  }
  if (event.ctrlKey === false || event.metaKey || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'm') return
  event.preventDefault()
  WebDevMenu.toggle()
})

let toast: HTMLDivElement | undefined

class WebDevToast extends HybridObject implements DevToast {
  /** SF Symbols aren't available in browsers, so the pill shows only the message. */
  static show(message: string, _symbol: string, onPress?: () => void) {
    WebDevToast.hide()
    const element = overlay('nitro-dev-panel nitro-dev-toast')
    element.textContent = message
    if (onPress !== undefined) {
      element.style.cursor = 'pointer'
      element.addEventListener('click', () => {
        try {
          onPress()
        } catch (error) {
          reportUIError(error)
        }
      })
    }
    element.animate([{ opacity: 0, translate: '0 -12px' }, { opacity: 1, translate: '0 0' }], { duration: 200, easing: 'ease-out' })
    toast = element
  }

  static hide() {
    const element = toast
    toast = undefined
    if (element === undefined) return
    element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150 }).finished.then(() => element.remove(), () => element.remove())
  }
}

// Shows progress while the page loads its bundles, like the native loading view. The dev client hides it on the first commit.
browser.queueMicrotask(() => WebDevLoadingView.showReload())

registerHybridClass('dev.DevBundles', WebDevBundles satisfies StaticMembers<typeof DevBundles>)
registerHybridClass('dev.DevErrors', WebDevErrors satisfies StaticMembers<typeof DevErrors>)
registerHybridClass('dev.DevLoadingView', WebDevLoadingView satisfies StaticMembers<typeof DevLoadingView>)
registerHybridClass('dev.DevMenu', WebDevMenu satisfies StaticMembers<typeof DevMenu>)
registerHybridClass('dev.DevToast', WebDevToast satisfies StaticMembers<typeof DevToast>)
