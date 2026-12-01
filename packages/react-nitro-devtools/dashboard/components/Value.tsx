import { useState, type ReactNode } from 'react'
import type { Serialized } from '../../src/protocol'

/** Converts parsed JSON, or any plain value, into the shape the app sends. */
export function fromJSON(value: unknown, depth = 0): Serialized {
  if (value === null) return { t: 'null' }
  switch (typeof value) {
    case 'string':
      return { t: 'string', v: value }
    case 'number':
      return { t: 'number', v: value }
    case 'boolean':
      return { t: 'boolean', v: value }
    case 'undefined':
      return { t: 'undefined' }
    case 'object':
      break
    default:
      return { t: 'unserializable', v: String(value) }
  }
  if (depth > 64) return { t: 'depth', cls: 'Object' }
  if (Array.isArray(value)) {
    const items = value.map((item: unknown) => fromJSON(item, depth + 1))
    return { t: 'array', size: items.length, items: items }
  }
  const entries = Object.entries(value).map(([key, item]: [string, unknown]): [string, Serialized] => [key, fromJSON(item, depth + 1)])
  return { t: 'object', cls: 'Object', entries: entries }
}

/** Parses text that looks like JSON. */
export function tryParseJSON(text: string): { ok: true; value: unknown } | { ok: false } {
  const trimmed = text.trim()
  if (trimmed === '' || !/^[[{"]|^(true|false|null|-?\d)/.test(trimmed)) return { ok: false }
  try {
    const value: unknown = JSON.parse(trimmed)
    return { ok: true, value: value }
  } catch {
    return { ok: false }
  }
}

function isExpandable(value: Serialized) {
  switch (value.t) {
    case 'object':
      return value.entries.length > 0 || (value.more ?? 0) > 0
    case 'array':
    case 'set':
      return value.items.length > 0
    case 'map':
      return value.entries.length > 0
    case 'error':
      return value.stack !== undefined || (value.props?.length ?? 0) > 0
    case 'string':
      return value.v.length > 200 || value.v.includes('\n')
    default:
      return false
  }
}

function quote(text: string) {
  return JSON.stringify(text)
}

function previewText(value: Serialized, nested = false): string {
  switch (value.t) {
    case 'string':
      if (!nested) return value.v
      return quote(value.v.length > 60 ? `${value.v.slice(0, 60)}…` : value.v)
    case 'object': {
      if (nested) return value.cls === 'Object' ? '{…}' : value.cls
      const inner = value.entries.slice(0, 5).map(([key, item]) => `${key}: ${previewText(item, true)}`)
      if (value.entries.length > 5 || value.more !== undefined) inner.push('…')
      const prefix = value.cls === 'Object' ? '' : `${value.cls} `
      return `${prefix}{${inner.join(', ')}}`
    }
    case 'array': {
      if (nested) return `Array(${value.size})`
      const inner = value.items.slice(0, 8).map((item) => previewText(item, true))
      if (value.size > 8) inner.push('…')
      return `(${value.size}) [${inner.join(', ')}]`
    }
    case 'map':
      return `Map(${value.size})`
    case 'set':
      return `Set(${value.size})`
    case 'buffer':
      return `${value.cls}(${value.size})`
    case 'circular':
      return `[Circular ${value.cls}]`
    case 'depth':
      if (value.size !== undefined) return `${value.cls}(${value.size})`
      return value.cls === 'Object' ? '{…}' : value.cls
    case 'error':
      return `${value.name}: ${value.message}`
    default:
      return valueToText(value)
  }
}

/** Plain text, used for `%s` substitution, filtering and copying. */
export function valueToText(value: Serialized): string {
  switch (value.t) {
    case 'string':
    case 'symbol':
    case 'date':
    case 'regexp':
    case 'unserializable':
      return value.v
    case 'number':
    case 'boolean':
      return String(value.v)
    case 'bigint':
      return `${value.v}n`
    case 'undefined':
    case 'null':
      return value.t
    case 'function':
      return `ƒ ${value.name}()`
    case 'error':
      return value.stack ?? `${value.name}: ${value.message}`
    default:
      return previewText(value)
  }
}

function Primitive({ value, top }: { value: Serialized; top: boolean }) {
  switch (value.t) {
    case 'string':
      if (top) {
        return (
          <span className="v-text">
            {value.v}
            {value.truncated !== undefined ? <span className="v-muted"> …({value.truncated} characters)</span> : null}
          </span>
        )
      }
      return <span className="v-string">{quote(value.v.length > 300 ? `${value.v.slice(0, 300)}…` : value.v)}</span>
    case 'number':
    case 'bigint':
    case 'boolean':
      return <span className="v-number">{valueToText(value)}</span>
    case 'undefined':
    case 'null':
    case 'symbol':
      return <span className="v-null">{valueToText(value)}</span>
    case 'function':
      return <span className="v-function"><i>ƒ</i> {value.name}()</span>
    case 'date':
    case 'regexp':
      return <span className="v-date">{value.v}</span>
    default:
      return <span className="v-object">{previewText(value)}</span>
  }
}

function children(value: Serialized): [ReactNode, Serialized][] {
  switch (value.t) {
    case 'object': {
      const list: [ReactNode, Serialized][] = value.entries.map(([key, item]) => [key, item])
      if (value.more !== undefined) list.push([<span className="v-muted">…</span>, { t: 'unserializable', v: `${value.more} more keys` }])
      return list
    }
    case 'array': {
      const list: [ReactNode, Serialized][] = value.items.map((item, index) => [String(index), item])
      if (value.size > value.items.length) list.push([<span className="v-muted">…</span>, { t: 'unserializable', v: `${value.size - value.items.length} more items` }])
      return list
    }
    case 'set':
      return value.items.map((item, index) => [String(index), item])
    case 'map':
      return value.entries.map(([key, item], index) => [String(index), { t: 'object', cls: 'Entry', entries: [['key', key], ['value', item]] }])
    case 'error':
      return (value.props ?? []).map(([key, item]) => [key, item])
    default:
      return []
  }
}

function Caret({ open }: { open: boolean }) {
  return <span className={`v-caret ${open ? 'open' : ''}`}>▶</span>
}

/** An expandable value, like a browser console's object preview. `top` shows strings unquoted. */
export function Value({ value, name, top = false, defaultOpen = false }: { value: Serialized; name?: ReactNode; top?: boolean; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const label = name === undefined ? null : <><span className="v-key">{name}</span><span className="v-colon">: </span></>
  const unquoted = top && name === undefined

  if (!isExpandable(value)) return <span className="v-line">{label}<Primitive value={value} top={unquoted} /></span>

  if (value.t === 'string') {
    return (
      <span className="v-node">
        <span className="v-toggle" onClick={() => setOpen(!open)}>{label}<Caret open={open} /></span>
        {open ? <pre className="v-longtext">{value.v}</pre> : <Primitive value={value} top={unquoted} />}
      </span>
    )
  }

  const summary = value.t === 'error' ? <span className="v-error">{value.name}: {value.message}</span> : <span className="v-object">{previewText(value)}</span>
  return (
    <span className="v-node">
      <span className="v-toggle" onClick={() => setOpen(!open)}>{label}<Caret open={open} />{summary}</span>
      {open ? (
        <div className="v-children">
          {value.t === 'error' && value.stack !== undefined ? <pre className="v-stack">{value.stack}</pre> : null}
          {children(value).map(([key, item], index) => <div key={index}><Value name={key} value={item} /></div>)}
        </div>
      ) : null}
    </span>
  )
}

/** Shows text as a JSON tree when it parses, or as preformatted text. */
export function JSONOrText({ text, defaultOpen = true }: { text: string; defaultOpen?: boolean }) {
  const parsed = tryParseJSON(text)
  if (parsed.ok && typeof parsed.value === 'object' && parsed.value !== null) {
    return <div className="json-tree"><Value value={fromJSON(parsed.value)} defaultOpen={defaultOpen} /></div>
  }
  return <pre className="raw-text">{text}</pre>
}
