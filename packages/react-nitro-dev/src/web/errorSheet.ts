type Token = { text: string; light: number; dark: number }
type Source = { fileName: string; line: number; firstLine: number; code: string; editorLocation: string | null; tokens: Token[][] }
type Frame = { name: string; file: string; line: number; column: number; internal: boolean; editorLocation: string | null }

/** The dev server's mapping of a message to original source, as returned by `/symbolicate`. */
export type Symbolication = { message: string; frames: Frame[]; source: Source | null }

export type Report = { title: string; message: string; occurrences: number; symbolication: Symbolication | undefined }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isLocation(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function isToken(value: unknown): value is Token {
  return isRecord(value) && typeof value.text === 'string' && typeof value.light === 'number' && typeof value.dark === 'number'
}

function isFrame(value: unknown): value is Frame {
  return isRecord(value) && typeof value.name === 'string' && typeof value.file === 'string' && typeof value.line === 'number'
    && typeof value.column === 'number' && typeof value.internal === 'boolean' && isLocation(value.editorLocation)
}

function isSource(value: unknown): value is Source {
  return isRecord(value) && typeof value.fileName === 'string' && typeof value.line === 'number' && typeof value.firstLine === 'number'
    && typeof value.code === 'string' && isLocation(value.editorLocation)
    && Array.isArray(value.tokens) && value.tokens.every((line) => Array.isArray(line) && line.every(isToken))
}

export function isSymbolication(value: unknown): value is Symbolication {
  return isRecord(value) && typeof value.message === 'string' && Array.isArray(value.frames) && value.frames.every(isFrame)
    && (value.source === null || isSource(value.source))
}

/** Matches stack frames as V8 and Hermes write them (`at name (file:1:2)`) and as Safari and Firefox do (`name@file:1:2`). */
export function isFrameLine(line: string): boolean {
  const trimmed = line.trim()
  return trimmed.startsWith('at ') || /^(?:[^@\s]*|(?:global|module|eval) code)@(?:.*:\d+:\d+|\[native code\])$/.test(trimmed)
}

function split(message: string): { summary: string; rest: string[] } {
  const lines = message.split('\n')
  const end = lines.findIndex(isFrameLine)
  const head = end === -1 ? lines : lines.slice(0, end)
  return { summary: head.join('\n').trim(), rest: end === -1 ? [] : lines.slice(end) }
}

/** The message without its stack, as the native sheet shows it. */
export function summary(message: string): string {
  return split(message).summary
}

/** Lines after the stack starts that are not frames, such as React's component stack or a cause. */
export function details(message: string): string {
  return split(message).rest.filter((line) => isFrameLine(line) === false).join('\n').trim()
}

const sans = 'system-ui,-apple-system,"Segoe UI",sans-serif'
const mono = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace'
const secondary = 'light-dark(rgba(60,60,67,0.6),rgba(235,235,245,0.6))'
const separator = 'light-dark(rgba(60,60,67,0.29),rgba(84,84,88,0.6))'
const fill = 'light-dark(rgba(116,116,128,0.08),rgba(118,118,128,0.24))'
const tint = 'light-dark(#007aff,#0a84ff)'

export const pink = 'light-dark(#ff2d55,#ff375f)'
export const yellow = 'light-dark(#ffcc00,#ffd60a)'

export function isWarning(report: Report): boolean {
  return report.title.endsWith('Warning')
}

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`
}

function palette(report: Report) {
  if (isWarning(report)) {
    return { accent: yellow, text: 'light-dark(#4d3d00,#ffd60a)', tint: 'light-dark(rgba(255,204,0,0.06),rgba(255,214,10,0.06))', header: 'light-dark(rgba(255,204,0,0.04),rgba(255,214,10,0.04))' }
  }
  return { accent: pink, text: 'light-dark(#4d0e1a,#ff375f)', tint: 'light-dark(rgba(255,45,85,0.06),rgba(255,55,95,0.06))', header: 'light-dark(rgba(255,45,85,0.04),rgba(255,55,95,0.04))' }
}

export function element(tag: string, style: string, text?: string): HTMLElement {
  const node = document.createElement(tag)
  node.style.cssText = style
  if (text !== undefined) node.textContent = text
  return node
}

function pressable(style: string, label: string, onPress: (() => void) | undefined): HTMLElement {
  if (onPress === undefined) return element('div', style)
  const node = element('button', `all:unset;box-sizing:border-box;cursor:pointer;${style}`)
  node.setAttribute('aria-label', label)
  node.addEventListener('click', onPress)
  return node
}

export type SheetAction = { label: string; onPress: () => void; disabled?: boolean }

export type SheetOptions = {
  openInEditor: (location: string) => void
  actions: SheetAction[]
  position?: string
}

function sourceCard(source: Source, colors: ReturnType<typeof palette>, openInEditor: (location: string) => void): HTMLElement[] {
  const editorLocation = source.editorLocation
  const fileName = source.fileName.split('/').at(-1) ?? source.fileName
  const label = `Open ${source.fileName}, line ${source.line} in editor`
  const fileRow = pressable('display:flex;align-items:center;gap:8px;width:100%;padding:12px 20px', label, editorLocation === null ? undefined : () => openInEditor(editorLocation))
  fileRow.dataset.insetFocus = ''
  fileRow.append(
    element('span', `font:600 15px ${sans};flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap`, fileName),
    element('span', `font:15px ${sans};color:${secondary}`, `Line ${source.line}`),
  )
  if (editorLocation !== null) fileRow.append(element('span', `font:600 17px ${sans};color:${secondary}`, '›'))

  const lines = source.code.split('\n')
  const digits = String(source.firstLine + lines.length - 1).length
  const code = element('div', `overflow-x:auto;padding:8px 0;font:13px/21px ${mono}`)
  const rows = element('div', 'display:inline-block;min-width:100%')
  lines.forEach((line, index) => {
    const number = source.firstLine + index
    const selected = number === source.line
    const row = element('div', `display:flex;white-space:pre;padding-right:12px;${selected ? `background:${colors.tint};border-radius:0 6px 6px 0;box-shadow:inset 2px 0 ${colors.accent}` : ''}`)
    row.append(element('span', `flex:none;width:${digits + 2}ch;text-align:center;color:${secondary};border-right:0.5px solid ${separator};margin-right:12px;user-select:none`, String(number)))
    const text = element('span', '')
    const tokens = source.tokens[index]
    if (tokens === undefined) text.textContent = line
    else for (const token of tokens) text.append(element('span', `color:light-dark(${hex(token.light)},${hex(token.dark)})`, token.text))
    row.append(text)
    if (selected) row.setAttribute('aria-current', 'true')
    rows.append(row)
  })
  code.append(rows)
  return [element('div', `height:0.5px;background:${separator}`), code, element('div', `height:0.5px;background:${separator}`), fileRow]
}

function frameRow(frame: Frame, openInEditor: (location: string) => void): HTMLElement {
  const editorLocation = frame.editorLocation
  const location = `${frame.file}:${frame.line}:${frame.column}`
  const row = pressable(`display:block;width:100%;padding:10px 12px;border-radius:12px;background:${fill}`, `Open ${frame.name} at ${location} in editor`, editorLocation === null ? undefined : () => openInEditor(editorLocation))
  row.append(
    element('div', `font:15px ${sans};overflow:hidden;text-overflow:ellipsis;white-space:nowrap`, frame.name),
    element('div', `font:12px ${sans};color:${secondary};margin-top:4px;overflow-wrap:anywhere`, location),
  )
  return row
}

function callStack(frames: Frame[], openInEditor: (location: string) => void): HTMLElement {
  const section = element('div', 'display:flex;flex-direction:column;gap:8px')
  section.append(element('div', `font:600 17px ${sans}`, 'Call Stack'))
  for (const frame of frames) if (frame.internal === false) section.append(frameRow(frame, openInEditor))
  const framework = frames.filter((frame) => frame.internal)
  if (framework.length > 0) {
    const group = element('details', '')
    group.append(element('summary', `cursor:pointer;font:13px ${sans};color:${secondary};padding:4px 0`, `Framework frames (${framework.length})`))
    const rows = element('div', 'display:flex;flex-direction:column;gap:8px;margin-top:8px')
    for (const frame of framework) rows.append(frameRow(frame, openInEditor))
    group.append(rows)
    section.append(group)
  }
  if (frames.length === 0) section.append(element('div', `font:15px ${sans};color:${secondary}`, 'No call stack available.'))
  return section
}

function preformatted(text: string): HTMLElement {
  return element('pre', `margin:0;white-space:pre-wrap;word-break:break-word;font:12px/1.5 ${mono};color:${secondary}`, text)
}

/** Renders a report like the native error sheet: the message, the original source and the call stack. */
export function renderSheet(report: Report, options: SheetOptions): HTMLElement {
  const colors = palette(report)
  const symbolication = report.symbolication
  const message = symbolication?.message ?? report.message
  const content = element('div', 'box-sizing:border-box;max-width:760px;margin:0 auto;padding:max(16px,env(safe-area-inset-top)) 20px max(20px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:24px')

  const card = element('div', 'border-radius:16px;overflow:hidden;background:light-dark(#fff,#1c1c1e)')
  const header = element('div', `padding:16px 20px;background:${colors.header};display:flex;flex-direction:column;gap:8px`)
  const titleRow = element('div', 'display:flex;align-items:center;gap:8px')
  titleRow.append(element('h2', `margin:0;font:600 13px ${sans};color:${colors.accent};text-transform:uppercase;letter-spacing:0.02em;flex:1`, report.title))
  if (report.occurrences > 1) {
    const badge = element('div', `font:600 12px ${sans};padding:2px 8px;border-radius:999px;background:${fill};color:${secondary}`, `×${report.occurrences}`)
    badge.setAttribute('aria-label', `Occurred ${report.occurrences} times`)
    titleRow.append(badge)
  }
  if (options.position !== undefined) titleRow.append(element('div', `font:13px ${sans};color:${secondary}`, options.position))
  header.append(titleRow, element('div', `font:600 17px/1.35 ${sans};color:${colors.text};white-space:pre-wrap;word-break:break-word`, summary(message)))
  card.append(header)
  if (symbolication?.source != null) card.append(...sourceCard(symbolication.source, colors, options.openInEditor))
  content.append(card)

  if (symbolication !== undefined) {
    content.append(callStack(symbolication.frames, options.openInEditor))
    const extra = details(message)
    if (extra !== '') content.append(preformatted(extra))
  } else {
    const rest = split(message).rest.join('\n').trim()
    if (rest !== '') content.append(preformatted(rest))
  }

  if (options.actions.length > 0) {
    const actions = element('div', 'display:flex;gap:8px;flex-wrap:wrap')
    for (const action of options.actions) {
      const node = element('button', `all:unset;cursor:pointer;padding:10px 16px;border-radius:10px;background:${fill};color:${tint};font:600 15px ${sans}`, action.label)
      node.dataset.action = action.label
      if (action.disabled === true) {
        node.setAttribute('disabled', '')
        node.style.opacity = '0.35'
        node.style.cursor = 'default'
      }
      node.addEventListener('click', action.onPress)
      actions.append(node)
    }
    content.append(actions)
  }
  return content
}
