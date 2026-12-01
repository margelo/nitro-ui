import { WebHybridObject } from 'react-nitro-core/web'
import { element, isSymbolication, isWarning, pink, renderSheet, yellow, type Report, type SheetAction } from './errorSheet'

const layerStyle = 'position:fixed;z-index:2147483646;box-sizing:border-box;'
const maxReports = 100

function button(label: string, onPress: () => void): HTMLElement {
  const node = element('button', 'all:unset;cursor:pointer;padding:8px 14px;border-radius:8px;background:rgba(255,255,255,0.15);color:#fff;font:600 14px system-ui,sans-serif', label)
  node.addEventListener('click', onPress)
  return node
}

let serverURL = typeof location === 'undefined' ? '' : location.origin
let onReload: (() => void) | undefined
const reports: Report[] = []
let selected = 0
let sheetRequested = false
let buildError: Report | undefined
let sheet: HTMLElement | undefined
let renderedReport: Report | undefined
let badge: HTMLElement | undefined
let returnFocus: Element | null = null

function installFocusStyle(): void {
  if (document.querySelector('style[data-react-nitro-dev-style]') !== null) return
  const style = document.createElement('style')
  style.dataset.reactNitroDevStyle = ''
  // Inline `all:unset` removes the browser's focus ring, so the dev overlays draw their own.
  style.textContent = '[data-react-nitro-dev] button:focus-visible,[data-react-nitro-dev] summary:focus-visible,button[data-react-nitro-dev]:focus-visible{outline:2px solid #0a84ff !important;outline-offset:2px !important}[data-react-nitro-dev] [data-inset-focus]:focus-visible{outline-offset:-2px !important}'
  document.head.append(style)
}

function openInEditor(location: string): void {
  fetch(`${serverURL}/open-in-editor`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ location: location }) }).catch(() => {})
}

/** Maps the report's frames to original source on the dev server, then renders it again. */
function symbolicate(report: Report): void {
  fetch(`${serverURL}/symbolicate`, { method: 'POST', body: report.message })
    .then((response) => response.ok ? response.json() : undefined)
    .then((value: unknown) => {
      if (isSymbolication(value) === false) return
      report.symbolication = value
      if (visibleReport() === report) update()
    })
    .catch(() => {})
}

/** A build error stays on screen until the next build; other reports wait behind the badge until it is pressed. */
function visibleReport(): Report | undefined {
  if (buildError !== undefined) return buildError
  return sheetRequested ? reports[selected] : undefined
}

function copyWithSelection(text: string): void {
  const active = document.activeElement
  const field = document.createElement('textarea')
  field.value = text
  field.readOnly = true
  field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none'
  const host = sheet ?? document.body
  host.append(field)
  field.select()
  // iOS Safari ignores select() on a read-only field.
  field.setSelectionRange(0, text.length)
  document.execCommand('copy')
  field.remove()
  if (active instanceof HTMLElement) active.focus({ preventScroll: true })
}

function copy(report: Report): void {
  const text = report.symbolication?.message ?? report.message
  // The Clipboard API needs a secure context, which a dev server on a LAN address is not.
  if (window.isSecureContext && 'clipboard' in navigator) {
    navigator.clipboard.writeText(text).catch(() => copyWithSelection(text))
    return
  }
  copyWithSelection(text)
}

function select(index: number): void {
  selected = Math.min(Math.max(index, 0), reports.length - 1)
  update()
}

function hideSheet(): void {
  sheetRequested = false
  update()
}

function deleteSelected(): void {
  reports.splice(selected, 1)
  if (reports.length === 0) sheetRequested = false
  selected = Math.min(selected, Math.max(reports.length - 1, 0))
  update()
}

function actions(report: Report): SheetAction[] {
  const reload = onReload === undefined ? [] : [{ label: 'Reload', onPress: () => onReload?.() }]
  const copyAction = { label: 'Copy', onPress: () => copy(report) }
  // A build error closes only when an update builds again, so it offers just Reload and Copy.
  if (report === buildError) return [...reload, copyAction]
  const paging = reports.length > 1
    ? [
        { label: 'Previous', onPress: () => select(selected - 1), disabled: selected === 0 },
        { label: 'Next', onPress: () => select(selected + 1), disabled: selected === reports.length - 1 },
      ]
    : []
  return [...paging, ...reload, { label: 'Hide', onPress: hideSheet }, { label: 'Delete', onPress: deleteSelected }, copyAction]
}

function focusableIn(layer: HTMLElement): HTMLElement[] {
  return Array.from(layer.querySelectorAll<HTMLElement>('button:not([disabled]),summary'))
}

/** Whether the target belongs to another dev overlay, such as the dev menu, which handles its own keys and focus. */
function inOtherOverlay(target: EventTarget | null): boolean {
  return target instanceof Element && sheet?.contains(target) !== true && target.closest('[data-react-nitro-dev]') !== null
}

/** The open sheet, unless the dev menu is above it or something removed it from the page. */
function activeSheet(): HTMLElement | undefined {
  const current = sheet
  if (current === undefined || menu !== undefined) return undefined
  if (current.isConnected) return current
  closeSheet()
  return undefined
}

// The sheet listens on the document, so keys still reach it when the app moves focus behind it.
function onSheetKey(event: KeyboardEvent): void {
  const current = activeSheet()
  if (current === undefined || inOtherOverlay(event.target)) return
  if (event.key === 'Escape' && buildError === undefined) {
    // The sheet is modal, so the app behind it does not see the key either.
    event.preventDefault()
    event.stopPropagation()
    hideSheet()
    return
  }
  if (event.key !== 'Tab') return
  const focusable = focusableIn(current)
  const first = focusable[0]
  const last = focusable.at(-1)
  if (first === undefined || last === undefined) return
  const active = document.activeElement
  if (active === null || current.contains(active) === false) {
    event.preventDefault()
    if (event.shiftKey) last.focus()
    else first.focus()
  } else if (event.shiftKey && (active === first || active === current)) {
    event.preventDefault()
    last.focus()
  } else if (event.shiftKey === false && active === last) {
    event.preventDefault()
    first.focus()
  }
}

function keepFocus(event: FocusEvent): void {
  const current = activeSheet()
  if (current === undefined || inOtherOverlay(event.target)) return
  if (event.target instanceof Node && current.contains(event.target)) return
  current.focus({ preventScroll: true })
}

function focusKey(node: Element | null): string | undefined {
  if (node instanceof HTMLElement === false) return undefined
  return node.dataset.action ?? node.getAttribute('aria-label') ?? node.textContent ?? undefined
}

function renderSheetLayer(report: Report): void {
  installFocusStyle()
  const position = report !== buildError && reports.length > 1 ? `${selected + 1} of ${reports.length}` : undefined
  const content = renderSheet(report, { openInEditor: openInEditor, actions: actions(report), position: position })
  const current = sheet?.isConnected === true ? sheet : undefined
  if (current === undefined) {
    const layer = element('div', `${layerStyle}inset:0;overflow:auto;outline:none;color-scheme:light dark;background:light-dark(#f2f2f7,#000);color:light-dark(#000,#fff);font:15px system-ui,-apple-system,sans-serif;-webkit-text-size-adjust:100%`)
    layer.dataset.reactNitroDev = ''
    layer.setAttribute('role', 'dialog')
    layer.setAttribute('aria-modal', 'true')
    layer.tabIndex = -1
    document.addEventListener('keydown', onSheetKey, true)
    document.addEventListener('focusin', keepFocus, true)
    layer.append(content)
    // Reports open from the badge; a build error opens over whatever had focus.
    returnFocus = report === buildError || badge === undefined ? document.activeElement : badge
    document.body.append(layer)
    sheet = layer
    layer.focus({ preventScroll: true })
  } else {
    // Rendering again for a new count or source keeps the reader's place, open sections and focus.
    const same = renderedReport === report
    const scrollTop = current.scrollTop
    const open = Array.from(current.querySelectorAll('details'), (node) => node.open)
    const focused = current.contains(document.activeElement) ? document.activeElement : null
    const key = focused === current ? undefined : focusKey(focused)
    // Frames of a recursive function share a label, so the position among them finds the same row again.
    const position = focusableIn(current).filter((node) => focusKey(node) === key).findIndex((node) => node === focused)
    current.replaceChildren(content)
    if (same) {
      current.querySelectorAll('details').forEach((node, index) => {
        node.open = open[index] ?? false
      })
      current.scrollTop = scrollTop
    } else {
      current.scrollTop = 0
    }
    if (focused !== null) {
      const matches = key === undefined ? [] : focusableIn(current).filter((node) => focusKey(node) === key)
      const next = matches[position] ?? matches[0] ?? current
      next.focus({ preventScroll: true })
      // A new report starts at the top, which can leave the focused paging button out of view.
      if (same === false && next !== current) next.scrollIntoView({ block: 'nearest' })
    }
  }
  sheet?.setAttribute('aria-label', report.title)
  renderedReport = report
}

function closeSheet(): void {
  const current = sheet
  if (current === undefined) return
  const hadFocus = current.contains(document.activeElement)
  document.removeEventListener('keydown', onSheetKey, true)
  document.removeEventListener('focusin', keepFocus, true)
  current.remove()
  sheet = undefined
  renderedReport = undefined
  if (hadFocus && returnFocus instanceof HTMLElement && returnFocus.isConnected && returnFocus.style.display !== 'none') returnFocus.focus({ preventScroll: true })
  returnFocus = null
}

function badgePart(count: number, name: string, color: string): HTMLElement {
  const part = element('span', 'display:flex;align-items:center;gap:6px')
  part.append(element('span', `width:8px;height:8px;border-radius:4px;background:${color}`), element('span', '', `${count} ${name}${count === 1 ? '' : 's'}`))
  return part
}

function renderBadge(visible: boolean): void {
  if (visible === false) {
    if (badge !== undefined) badge.style.display = 'none'
    return
  }
  installFocusStyle()
  const existing = badge?.isConnected === true ? badge : undefined
  const current = existing ?? element('button', `all:unset;${layerStyle}left:50%;bottom:max(24px,env(safe-area-inset-bottom));translate:-50% 0;display:flex;gap:12px;align-items:center;padding:8px 14px;border-radius:999px;color-scheme:light dark;background:light-dark(rgba(242,242,247,0.94),rgba(44,44,46,0.94));color:light-dark(#000,#fff);box-shadow:0 4px 16px rgba(0,0,0,0.18);cursor:pointer;font:14px system-ui,-apple-system,sans-serif;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px)`)
  if (existing === undefined) {
    current.dataset.reactNitroDev = ''
    current.addEventListener('click', () => {
      sheetRequested = true
      update()
    })
    document.body.append(current)
    badge = current
  }
  const warnings = reports.filter(isWarning).length
  const errors = reports.length - warnings
  const parts: HTMLElement[] = []
  if (errors > 0) parts.push(badgePart(errors, 'Error', pink))
  if (warnings > 0) parts.push(badgePart(warnings, 'Warning', yellow))
  current.replaceChildren(...parts)
  current.setAttribute('aria-label', `${errors} ${errors === 1 ? 'error' : 'errors'}, ${warnings} ${warnings === 1 ? 'warning' : 'warnings'}`)
  current.style.display = 'flex'
}

function update(): void {
  const report = visibleReport()
  renderBadge(report === undefined && reports.length > 0)
  if (report === undefined) closeSheet()
  else renderSheetLayer(report)
}

export class DevErrors extends WebHybridObject {
  static setOnReload(reload?: () => void): void {
    onReload = reload
  }

  static configure(url: string): void {
    serverURL = url
  }

  static show(message: string, title: string): void {
    const index = reports.findIndex((report) => report.message === message && report.title === title)
    const existing = reports[index]
    if (existing !== undefined) {
      existing.occurrences += 1
      selected = index
      update()
      return
    }
    const report: Report = { title: title, message: message, occurrences: 1, symbolication: undefined }
    reports.push(report)
    if (reports.length > maxReports) reports.shift()
    selected = reports.length - 1
    update()
    symbolicate(report)
  }

  static hide(): void {
    reports.length = 0
    selected = 0
    sheetRequested = false
    update()
  }

  static showBuildError(title: string, message: string): void {
    if (buildError !== undefined && buildError.message === message && buildError.title === title) {
      buildError.occurrences += 1
      update()
      return
    }
    const report: Report = { title: title, message: message, occurrences: 1, symbolication: undefined }
    buildError = report
    update()
    symbolicate(report)
  }

  static hideBuildError(): void {
    buildError = undefined
    update()
  }
}

let loading: HTMLElement | undefined

function showLoading(text: string): void {
  loading ??= element('div', `${layerStyle}top:0;left:0;right:0;padding:6px 12px;padding-top:max(6px,env(safe-area-inset-top));background:#2563eb;color:#fff;text-align:center;font:600 13px system-ui,sans-serif`)
  loading.textContent = text
  if (loading.isConnected === false) document.body.append(loading)
}

export class DevLoadingView extends WebHybridObject {
  static showReload(): void {
    showLoading('Reloading…')
  }

  static showRefresh(): void {
    showLoading('Refreshing…')
  }

  static hide(): void {
    loading?.remove()
    loading = undefined
  }
}

let toast: HTMLElement | undefined

export class DevToast extends WebHybridObject {
  static show(message: string, _symbol: string, onPress?: () => void): void {
    toast?.remove()
    const node = element('div', `${layerStyle}left:50%;bottom:max(24px,env(safe-area-inset-bottom));translate:-50% 0;padding:10px 16px;border-radius:999px;background:rgba(28,28,30,0.92);color:#fff;font:600 14px system-ui,sans-serif;cursor:${onPress === undefined ? 'default' : 'pointer'}`, message)
    if (onPress !== undefined) node.addEventListener('click', onPress)
    document.body.append(node)
    toast = node
  }

  static hide(): void {
    toast?.remove()
    toast = undefined
  }
}

let menu: HTMLElement | undefined
let menuReturnFocus: Element | null = null
let connected = false
let onSwitchServer: (() => void) | undefined

export class DevMenu extends WebHybridObject {
  static setOnSwitchServer(callback?: () => void): void {
    onSwitchServer = callback
  }

  static setConnected(isConnected: boolean): void {
    connected = isConnected
  }

  static toggle(): void {
    if (menu !== undefined) {
      DevMenu.hide()
      return
    }
    const layer = element('div', `${layerStyle}inset:0;background:rgba(0,0,0,0.4);display:flex;align-items:flex-end;justify-content:center`)
    layer.dataset.reactNitroDev = ''
    const sheet = element('div', 'background:#1c1c1e;color:#fff;border-radius:14px 14px 0 0;padding:16px;padding-bottom:max(16px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px;min-width:min(420px,100vw);box-sizing:border-box')
    sheet.append(element('div', 'font:600 13px system-ui,sans-serif;opacity:.7', `React Nitro · ${connected ? 'Connected' : 'Disconnected'} · ${serverURL}`))
    sheet.append(button('Reload', () => location.reload()))
    if (onSwitchServer !== undefined) sheet.append(button('Switch server', () => onSwitchServer?.()))
    sheet.append(button('Close', () => DevMenu.hide()))
    layer.append(sheet)
    layer.setAttribute('role', 'dialog')
    layer.setAttribute('aria-modal', 'true')
    layer.setAttribute('aria-label', 'Developer menu')
    layer.addEventListener('click', (event) => {
      if (event.target === layer) DevMenu.hide()
    })
    layer.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      DevMenu.hide()
    })
    menuReturnFocus = document.activeElement
    document.body.append(layer)
    menu = layer
    sheet.querySelector('button')?.focus({ preventScroll: true })
  }

  static hide(): void {
    const current = menu
    if (current === undefined) return
    const hadFocus = current.contains(document.activeElement)
    current.remove()
    menu = undefined
    if (hadFocus && menuReturnFocus instanceof HTMLElement && menuReturnFocus.isConnected) menuReturnFocus.focus({ preventScroll: true })
    menuReturnFocus = null
  }
}

export class DevBundles extends WebHybridObject {
  static getServerURL(): string {
    return serverURL
  }

  static isSavedBundle(): boolean {
    return false
  }

  static hasAppBundle(): boolean {
    return true
  }

  static showLauncher(_onOpen: (serverURL: string, useSavedBundle: boolean) => void, _onClose?: () => void): void {}

  static openAfterRestart(url: string, _useSavedBundle: boolean): void {
    if (url !== location.origin) location.assign(url)
  }

  static hideLauncher(): void {}
}
