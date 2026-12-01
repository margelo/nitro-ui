import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { z } from 'zod'
import type { ConsoleEntry, Serialized } from '../../src/protocol'
import { client, errorMessage, rpc, useClient } from '../client'
import { Value, valueToText } from '../components/Value'

type Level = 'error' | 'warn' | 'info' | 'debug'
const levels: { id: Level; label: string }[] = [
  { id: 'error', label: 'Errors' },
  { id: 'warn', label: 'Warnings' },
  { id: 'info', label: 'Info' },
  { id: 'debug', label: 'Debug' },
]
const historyKey = 'nitro-devtools:history'

function levelGroup(entry: ConsoleEntry): Level | undefined {
  switch (entry.level) {
    case 'error':
    case 'warn':
    case 'debug':
      return entry.level
    case 'log':
    case 'info':
      return 'info'
    default:
      return undefined
  }
}

const allowedStyles = new Set(['color', 'background', 'background-color', 'font-weight', 'font-style', 'text-decoration', 'padding', 'border-radius'])

// Applies the safe subset of a `%c` style string.
function parseStyle(css: string): CSSProperties {
  const style: Record<string, string> = {}
  for (const declaration of css.split(';')) {
    const separator = declaration.indexOf(':')
    if (separator < 0) continue
    const name = declaration.slice(0, separator).trim().toLowerCase()
    if (!allowedStyles.has(name)) continue
    const property = name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
    style[property] = declaration.slice(separator + 1).trim()
  }
  return style
}

// Applies console format specifiers (%s %d %i %f %o %O %c) the way browsers do.
function formatMessage(args: Serialized[]): ReactNode[] {
  const [first, ...rest] = args
  if (first?.t !== 'string' || !/%[sdifoOc%]/.test(first.v)) {
    return args.map((arg, index) => <span key={index} className="c-arg"><Value value={arg} top /></span>)
  }
  const nodes: ReactNode[] = []
  const remaining = [...rest]
  let style: CSSProperties | undefined
  let buffer = ''
  const pushText = () => {
    if (buffer === '') return
    nodes.push(<span key={nodes.length} style={style}>{buffer}</span>)
    buffer = ''
  }
  const parts = first.v.split(/(%[sdifoOc%])/)
  for (const part of parts) {
    if (part === '%%') {
      buffer += '%'
      continue
    }
    if (part.length !== 2 || !part.startsWith('%') || !'sdifoOc'.includes(part.charAt(1))) {
      buffer += part
      continue
    }
    const specifier = part.charAt(1)
    const value = remaining.shift()
    if (specifier === 'c') {
      pushText()
      style = value?.t === 'string' ? parseStyle(value.v) : undefined
    } else if (value === undefined) {
      buffer += part
    } else if (specifier === 's') {
      buffer += valueToText(value)
    } else if (specifier === 'd' || specifier === 'i') {
      buffer += value.t === 'number' && typeof value.v === 'number' ? String(Math.trunc(value.v)) : 'NaN'
    } else if (specifier === 'f') {
      buffer += value.t === 'number' ? String(value.v) : 'NaN'
    } else {
      pushText()
      nodes.push(<span key={nodes.length} className="c-arg"><Value value={value} /></span>)
    }
  }
  pushText()
  for (const arg of remaining) nodes.push(<span key={nodes.length} className="c-arg"><Value value={arg} top /></span>)
  return nodes
}

const frameSchema = z.object({
  name: z.string(),
  file: z.string(),
  line: z.number(),
  column: z.number(),
  internal: z.boolean(),
  editorLocation: z.string().nullable(),
})
type Frame = z.infer<typeof frameSchema>
const symbolicatedSchema = z.object({ frames: z.array(frameSchema) })

const symbolicated = new Map<string, Promise<Frame[] | null>>()

/** Maps a bundle stack to source files with the dev server's source maps. */
export function symbolicate(stack: string) {
  const cached = symbolicated.get(stack)
  if (cached !== undefined) return cached
  const result = fetch('/symbolicate', { method: 'POST', body: stack })
    .then((response) => (response.ok ? response.json() : null))
    .then((json: unknown) => {
      const parsed = symbolicatedSchema.safeParse(json)
      return parsed.success ? parsed.data.frames : null
    })
    .catch(() => null)
  symbolicated.set(stack, result)
  return result
}

export function openInEditor(location: string) {
  void fetch('/open-in-editor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ location: location }),
  })
}

function Stack({ stack }: { stack: string }) {
  const [frames, setFrames] = useState<Frame[] | null | undefined>(undefined)
  const [showInternal, setShowInternal] = useState(false)
  useEffect(() => {
    let live = true
    void symbolicate(stack).then((result) => {
      if (live) setFrames(result)
    })
    return () => {
      live = false
    }
  }, [stack])
  if (frames === undefined) return <div className="c-stack v-muted">Mapping to source…</div>
  if (frames === null || frames.length === 0) return <pre className="c-stack">{stack}</pre>
  const visible = showInternal ? frames : frames.filter((frame) => !frame.internal)
  const hidden = frames.length - visible.length
  return (
    <div className="c-stack">
      {visible.map((frame, index) => {
        const location = `${frame.file}:${frame.line}:${frame.column}`
        const editorLocation = frame.editorLocation
        return (
          <div key={index} className={`c-frame ${frame.internal ? 'internal' : ''}`}>
            <span className="c-frame-name">{frame.name}</span>{' '}
            {editorLocation === null ? <span className="v-muted">{location}</span> : <a onClick={() => openInEditor(editorLocation)} title="Open in editor">{location}</a>}
          </div>
        )
      })}
      {hidden > 0 ? <button className="link" onClick={() => setShowInternal(true)}>Show {hidden} framework frames</button> : null}
    </div>
  )
}

function time(ts: number) {
  const date = new Date(ts)
  return `${date.toLocaleTimeString([], { hour12: false })}.${String(date.getMilliseconds()).padStart(3, '0')}`
}

function firstText(entry: ConsoleEntry) {
  const first = entry.args[0]
  return first?.t === 'string' ? first.v : ''
}

function Row({ entry }: { entry: ConsoleEntry }) {
  const [showStack, setShowStack] = useState(false)
  if (entry.level === 'system') {
    return <div className="c-row system"><span>{firstText(entry)}</span><span className="c-time">{time(entry.ts)}</span></div>
  }
  if (entry.level === 'command') {
    return <div className="c-row command"><span className="c-icon">›</span><pre className="c-code">{firstText(entry)}</pre></div>
  }
  if (entry.level === 'result') {
    return <div className="c-row result"><span className="c-icon">‹</span><div className="c-message"><Value value={entry.args[0] ?? { t: 'undefined' }} /></div></div>
  }
  const icons: Partial<Record<ConsoleEntry['level'], string>> = { error: '✕', warn: '⚠', debug: '•' }
  const stack = entry.stack
  return (
    <div className={`c-row ${entry.level}`}>
      <span className="c-icon">
        {stack === undefined ? icons[entry.level] : <span className={`v-caret ${showStack ? 'open' : ''}`} onClick={() => setShowStack(!showStack)}>▶</span>}
      </span>
      <div className="c-message">
        <div className="c-args">{formatMessage(entry.args)}</div>
        {showStack && stack !== undefined ? <Stack stack={stack} /> : null}
      </div>
      <span className="c-time">{time(entry.ts)}</span>
    </div>
  )
}

function matches(entry: ConsoleEntry, include: string[], exclude: string[]) {
  if (include.length === 0 && exclude.length === 0) return true
  const text = entry.args.map(valueToText).join(' ').toLowerCase()
  return include.every((token) => text.includes(token)) && !exclude.some((token) => text.includes(token))
}

function loadHistory(): string[] {
  try {
    const parsed = z.array(z.string()).safeParse(JSON.parse(localStorage.getItem(historyKey) ?? '[]'))
    return parsed.success ? parsed.data : []
  } catch {
    return []
  }
}

export function ConsolePanel() {
  const state = useClient()
  const [filter, setFilter] = useState('')
  const [shown, setShown] = useState<Set<Level>>(() => new Set(['error', 'warn', 'info', 'debug']))
  const [input, setInput] = useState('')
  const history = useRef(loadHistory())
  const historyIndex = useRef(-1)
  const listRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)

  const tokens = filter.toLowerCase().split(/\s+/).filter((token) => token !== '')
  const include = tokens.filter((token) => !token.startsWith('-'))
  const exclude = tokens.filter((token) => token.startsWith('-') && token.length > 1).map((token) => token.slice(1))

  const counts = useMemo(() => ({
    errors: state.console.filter((entry) => entry.level === 'error').length,
    warnings: state.console.filter((entry) => entry.level === 'warn').length,
  }), [state.console])

  const visible = state.console.filter((entry) => {
    const group = levelGroup(entry)
    if (group !== undefined && !shown.has(group)) return false
    return entry.level === 'system' || matches(entry, include, exclude)
  })

  useLayoutEffect(() => {
    const list = listRef.current
    if (list !== null && stickToBottom.current) list.scrollTop = list.scrollHeight
  })

  function toggle(level: Level) {
    const next = new Set(shown)
    if (next.has(level)) next.delete(level)
    else next.add(level)
    setShown(next)
  }

  function recall(index: number) {
    historyIndex.current = index
    setInput(index < 0 ? '' : (history.current[index] ?? ''))
  }

  async function run() {
    const code = input.trim()
    if (code === '') return
    history.current = [code, ...history.current.filter((item) => item !== code)].slice(0, 100)
    localStorage.setItem(historyKey, JSON.stringify(history.current))
    historyIndex.current = -1
    setInput('')
    stickToBottom.current = true
    const id = `local-${Date.now()}`
    client.addLocalConsole({ id: id, level: 'command', ts: Date.now(), args: [{ t: 'string', v: code }] })
    try {
      const result = await rpc['console.eval']({ code: code })
      if (result.error !== undefined) client.addLocalConsole({ id: `${id}-result`, level: 'error', ts: Date.now(), args: [{ t: 'string', v: 'Uncaught' }, result.error] })
      else client.addLocalConsole({ id: `${id}-result`, level: 'result', ts: Date.now(), args: [result.value ?? { t: 'undefined' }] })
    } catch (error) {
      client.addLocalConsole({ id: `${id}-result`, level: 'error', ts: Date.now(), args: [{ t: 'string', v: errorMessage(error) }] })
    }
  }

  return (
    <div className="panel console-panel">
      <div className="toolbar">
        <button className="icon-button" title="Clear the console" onClick={() => client.clear('console')}>⊘</button>
        <input className="filter" placeholder="Filter (-text excludes)" value={filter} onChange={(event) => setFilter(event.target.value)} />
        <div className="chips">
          {levels.map((level) => (
            <button key={level.id} className={`chip ${shown.has(level.id) ? 'on' : ''}`} onClick={() => toggle(level.id)}>{level.label}</button>
          ))}
        </div>
        <label className="check"><input type="checkbox" checked={state.preserveLog} onChange={(event) => client.setPreserveLog(event.target.checked)} /> Preserve log</label>
        <span className="spacer" />
        {counts.errors > 0 ? <span className="count error">✕ {counts.errors}</span> : null}
        {counts.warnings > 0 ? <span className="count warn">⚠ {counts.warnings}</span> : null}
        <span className="v-muted">{visible.length} shown</span>
      </div>
      <div
        className="console-list"
        ref={listRef}
        onScroll={(event) => {
          const list = event.currentTarget
          stickToBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 24
        }}
      >
        {visible.length === 0 ? <div className="empty">{filter === '' ? 'No messages yet.' : 'No messages match the filter.'}</div> : null}
        {visible.map((entry) => <Row key={entry.id} entry={entry} />)}
      </div>
      <div className="repl">
        <span className="c-icon prompt">›</span>
        <textarea
          rows={Math.min(8, input.split('\n').length)}
          value={input}
          placeholder="Evaluate JavaScript in the app (Enter runs, Shift+Enter adds a line)"
          spellCheck={false}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              void run()
            } else if (event.key === 'ArrowUp' && !input.includes('\n') && historyIndex.current + 1 < history.current.length) {
              event.preventDefault()
              recall(historyIndex.current + 1)
            } else if (event.key === 'ArrowDown' && !input.includes('\n') && historyIndex.current >= 0) {
              event.preventDefault()
              recall(historyIndex.current - 1)
            }
          }}
        />
      </div>
    </div>
  )
}
