import { useMemo, useState } from 'react'
import type { NetworkBody, NetworkEntry } from '../../src/protocol'
import { client, useClient } from '../client'
import { JSONOrText } from '../components/Value'

const filters = [
  { id: 'all', label: 'All' },
  { id: 'json', label: 'JSON' },
  { id: 'text', label: 'Text' },
  { id: 'binary', label: 'Binary' },
  { id: 'failed', label: 'Failed' },
] as const
type Filter = (typeof filters)[number]['id']

const detailTabs = [
  { id: 'headers', label: 'Headers' },
  { id: 'payload', label: 'Payload' },
  { id: 'response', label: 'Response' },
  { id: 'timing', label: 'Timing' },
] as const
type DetailTab = (typeof detailTabs)[number]['id']

function header(headers: [string, string][] | undefined, name: string) {
  return headers?.find(([key]) => key.toLowerCase() === name)?.[1]
}

function shortType(entry: NetworkEntry) {
  const type = header(entry.responseHeaders, 'content-type') ?? entry.responseBody?.contentType ?? ''
  if (type === '') return entry.state === 'failed' ? '' : '—'
  const main = type.split(';')[0]?.trim() ?? type
  if (main.includes('json')) return 'json'
  return main.split('/')[1] ?? main
}

function formatBytes(size: number | undefined) {
  if (size === undefined) return '—'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} kB`
  return `${(size / 1024 / 1024).toFixed(2)} MB`
}

function formatMs(ms: number | undefined) {
  if (ms === undefined) return '—'
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`
}

// IDs alone ("1") say little, so they keep their parent segment ("posts/1").
function name(entry: NetworkEntry) {
  try {
    const url = new URL(entry.url)
    const segments = url.pathname.split('/').filter((segment) => segment !== '')
    const last = segments.at(-1)
    const keep = last !== undefined && segments.length > 1 && /^[\d-]+$|^[0-9a-f-]{16,}$/i.test(last) ? 2 : 1
    const path = segments.slice(-keep).join('/')
    return { name: `${path === '' ? url.host : path}${url.search}`, host: url.host }
  } catch {
    return { name: entry.url, host: '' }
  }
}

function statusClass(entry: NetworkEntry) {
  if (entry.state === 'failed') return 'failed'
  if (entry.status === undefined) return 'pending'
  if (entry.status >= 400) return 'failed'
  if (entry.status >= 300) return 'redirect'
  return 'ok'
}

function shellQuote(text: string) {
  return `'${text.replace(/'/g, `'\\''`)}'`
}

function curl(entry: NetworkEntry) {
  const parts = [`curl ${shellQuote(entry.url)}`]
  if (entry.method !== 'GET') parts.push(`-X ${entry.method}`)
  for (const [key, value] of entry.requestHeaders) parts.push(`-H ${shellQuote(`${key}: ${value}`)}`)
  if (entry.requestBody.kind === 'text' && entry.requestBody.text !== undefined) parts.push(`--data-raw ${shellQuote(entry.requestBody.text)}`)
  return parts.join(' \\\n  ')
}

function HeaderTable({ headers }: { headers: [string, string][] | undefined }) {
  if (headers === undefined || headers.length === 0) return <div className="v-muted pad">None</div>
  return (
    <table className="kv">
      <tbody>
        {headers.map(([key, value], index) => <tr key={index}><th>{key}</th><td>{value}</td></tr>)}
      </tbody>
    </table>
  )
}

function BodyView({ body, empty }: { body: NetworkBody | undefined; empty: string }) {
  const [raw, setRaw] = useState(false)
  if (body === undefined) return <div className="v-muted pad">Waiting for the response body…</div>
  switch (body.kind) {
    case 'none':
      return <div className="v-muted pad">{empty}</div>
    case 'text': {
      const text = body.text ?? ''
      return (
        <div className="body-view">
          <div className="body-toolbar">
            <label className="check"><input type="checkbox" checked={raw} onChange={(event) => setRaw(event.target.checked)} /> Raw</label>
            <span className="v-muted">{formatBytes(body.size)}{body.truncated === true ? ' (truncated)' : ''}</span>
            <button className="link" onClick={() => void navigator.clipboard.writeText(text)}>Copy</button>
          </div>
          {raw ? <pre className="raw-text">{text}</pre> : <JSONOrText text={text} />}
        </div>
      )
    }
    case 'form':
      return <HeaderTable headers={body.entries} />
    case 'binary':
    case 'blob':
      return <div className="v-muted pad">Binary data, {formatBytes(body.size)}{body.contentType !== undefined ? ` (${body.contentType})` : ''}</div>
    case 'unknown':
      return <div className="v-muted pad">{body.text ?? 'The body could not be read.'}</div>
  }
}

function statusText(entry: NetworkEntry) {
  if (entry.error !== undefined) return `(failed) ${entry.error}`
  if (entry.status === undefined) return 'Pending'
  return `${entry.status} ${entry.statusText ?? ''}`
}

function queryParams(url: string): [string, string][] {
  try {
    return [...new URL(url).searchParams.entries()]
  } catch {
    return []
  }
}

function Details({ entry, onClose }: { entry: NetworkEntry; onClose(): void }) {
  const [tab, setTab] = useState<DetailTab>('headers')
  const query = queryParams(entry.url)
  return (
    <div className="details">
      <div className="tabs small">
        <button className="icon-button" onClick={onClose} title="Close">✕</button>
        {detailTabs.map((item) => (
          <button key={item.id} className={`tab ${tab === item.id ? 'active' : ''}`} onClick={() => setTab(item.id)}>{item.label}</button>
        ))}
        <span className="spacer" />
        <button className="link" onClick={() => void navigator.clipboard.writeText(curl(entry))}>Copy as cURL</button>
      </div>
      <div className="details-body">
        {tab === 'headers' ? (
          <>
            <h4>General</h4>
            <table className="kv">
              <tbody>
                <tr><th>Request URL</th><td>{entry.url}</td></tr>
                <tr><th>Request method</th><td>{entry.method}</td></tr>
                <tr><th>Status</th><td><span className={`dot ${statusClass(entry)}`} /> {statusText(entry)}</td></tr>
                {entry.redirected === true ? <tr><th>Final URL</th><td>{entry.responseURL}</td></tr> : null}
              </tbody>
            </table>
            <h4>Response headers</h4>
            <HeaderTable headers={entry.responseHeaders} />
            <h4>Request headers</h4>
            <HeaderTable headers={entry.requestHeaders} />
          </>
        ) : null}
        {tab === 'payload' ? (
          <>
            {query.length > 0 ? <><h4>Query parameters</h4><HeaderTable headers={query} /></> : null}
            <h4>Request body</h4>
            <BodyView body={entry.requestBody} empty="This request has no body." />
          </>
        ) : null}
        {tab === 'response' ? (
          entry.state === 'failed' ? <div className="pad error-text">{entry.error}</div> : <BodyView body={entry.responseBody} empty="This response has no body." />
        ) : null}
        {tab === 'timing' ? (
          <table className="kv">
            <tbody>
              <tr><th>Started</th><td>{new Date(entry.startedAt).toLocaleTimeString([], { hour12: false })}</td></tr>
              <tr><th>Waiting (TTFB)</th><td>{formatMs(entry.ttfb)}</td></tr>
              <tr><th>Content download</th><td>{entry.duration !== undefined && entry.ttfb !== undefined ? formatMs(entry.duration - entry.ttfb) : '—'}</td></tr>
              <tr><th>Total</th><td>{formatMs(entry.duration)}</td></tr>
            </tbody>
          </table>
        ) : null}
      </div>
    </div>
  )
}

function passes(entry: NetworkEntry, filter: Filter) {
  const type = shortType(entry)
  switch (filter) {
    case 'all':
      return true
    case 'json':
      return type === 'json'
    case 'text':
      return type !== 'json' && entry.responseBody?.kind === 'text'
    case 'binary':
      return entry.responseBody?.kind === 'binary'
    case 'failed':
      return statusClass(entry) === 'failed'
  }
}

function timeLabel(entry: NetworkEntry) {
  return entry.state === 'pending' || entry.state === 'headers' ? 'Pending' : formatMs(entry.duration)
}

function statusLabel(entry: NetworkEntry) {
  if (entry.state === 'failed') return entry.aborted === true ? '(canceled)' : '(failed)'
  return entry.status ?? '(pending)'
}

export function NetworkPanel() {
  const state = useClient()
  const [text, setText] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const entries = useMemo(() => {
    const needle = text.toLowerCase()
    return state.network.filter((entry) => {
      if (needle !== '' && !entry.url.toLowerCase().includes(needle) && !entry.method.toLowerCase().includes(needle)) return false
      return passes(entry, filter)
    })
  }, [state.network, text, filter])

  const selected = state.network.find((entry) => entry.id === selectedId)
  const start = entries[0]?.startedAt ?? 0
  const end = Math.max(start + 1, ...entries.map((entry) => entry.startedAt + (entry.duration ?? entry.ttfb ?? 0)))
  const transferred = entries.reduce((sum, entry) => sum + (entry.responseBody?.size ?? 0), 0)

  return (
    <div className="panel network-panel">
      <div className="toolbar">
        <button className="icon-button" title="Clear" onClick={() => { client.clear('network'); setSelectedId(null) }}>⊘</button>
        <input className="filter" placeholder="Filter URLs" value={text} onChange={(event) => setText(event.target.value)} />
        <div className="chips">
          {filters.map((item) => (
            <button key={item.id} className={`chip ${filter === item.id ? 'on' : ''}`} onClick={() => setFilter(item.id)}>{item.label}</button>
          ))}
        </div>
        <label className="check"><input type="checkbox" checked={state.preserveLog} onChange={(event) => client.setPreserveLog(event.target.checked)} /> Preserve log</label>
        <span className="spacer" />
        <span className="v-muted">{entries.length} requests · {formatBytes(transferred)}</span>
      </div>
      <div className={`split ${selected !== undefined ? 'with-details' : ''}`}>
        <div className="table-wrap">
          <table className="grid">
            <thead>
              <tr>
                <th style={{ width: '30%' }}>Name</th>
                <th>Status</th>
                <th>Method</th>
                {selected === undefined ? <th>Domain</th> : null}
                <th>Type</th>
                <th>Size</th>
                <th>Time</th>
                {selected === undefined ? <th style={{ width: '18%' }}>Waterfall</th> : null}
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const label = name(entry)
                const status = statusClass(entry)
                const offset = ((entry.startedAt - start) / (end - start)) * 100
                const width = Math.max(((entry.duration ?? entry.ttfb ?? 0) / (end - start)) * 100, 0.8)
                return (
                  <tr key={entry.id} className={`${status} ${entry.id === selectedId ? 'selected' : ''}`} onClick={() => setSelectedId(entry.id)}>
                    <td title={entry.url}>{label.name}</td>
                    <td>{statusLabel(entry)}</td>
                    <td>{entry.method}</td>
                    {selected === undefined ? <td className="v-muted">{label.host}</td> : null}
                    <td>{shortType(entry)}</td>
                    <td>{formatBytes(entry.responseBody?.size)}</td>
                    <td>{timeLabel(entry)}</td>
                    {selected === undefined ? (
                      <td><div className="waterfall"><div className={`bar ${status}`} style={{ left: `${offset}%`, width: `${width}%` }} /></div></td>
                    ) : null}
                  </tr>
                )
              })}
            </tbody>
          </table>
          {entries.length === 0 ? <div className="empty">No requests yet. Requests made with fetch, including axios, appear here.</div> : null}
        </div>
        {selected !== undefined ? <Details key={selected.id} entry={selected} onClose={() => setSelectedId(null)} /> : null}
      </div>
    </div>
  )
}
