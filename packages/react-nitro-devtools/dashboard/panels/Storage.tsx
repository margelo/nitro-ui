import { useCallback, useEffect, useMemo, useState } from 'react'
import { storageValueTypeSchema, type StorageEntry, type StorageValueType, type StoreSummary } from '../../src/protocol'
import { client, errorMessage, rpc, useClient } from '../client'
import { JSONOrText, tryParseJSON } from '../components/Value'

function formatBytes(size: number) {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} kB`
  return `${(size / 1024 / 1024).toFixed(2)} MB`
}

function preview(entry: StorageEntry) {
  if (entry.type === 'buffer') return `ArrayBuffer(${entry.size ?? 0})`
  if (entry.value === null) return 'undefined'
  const text = String(entry.value)
  return text.length > 160 ? `${text.slice(0, 160)}…` : text
}

interface Draft {
  key: string
  type: StorageValueType
  value: string
  isNew: boolean
}

// JSON strings open pretty-printed and save back compact, the way apps usually write them.
function editableText(entry: StorageEntry) {
  const text = entry.value === null ? '' : String(entry.value)
  if (entry.type !== 'string') return text
  const parsed = tryParseJSON(text)
  return parsed.ok && typeof parsed.value === 'object' && parsed.value !== null ? JSON.stringify(parsed.value, null, 2) : text
}

function draftFor(entry: StorageEntry): Draft {
  return { key: entry.key, type: entry.type, value: editableText(entry), isNew: false }
}

function compact(text: string) {
  const parsed = tryParseJSON(text)
  return parsed.ok && typeof parsed.value === 'object' && parsed.value !== null ? JSON.stringify(parsed.value) : text
}

function EntryValue({ entry }: { entry: StorageEntry }) {
  if (entry.type === 'string') return <JSONOrText text={String(entry.value ?? '')} />
  if (entry.type === 'buffer') return <div className="v-muted pad">ArrayBuffer of {entry.size ?? 0} bytes</div>
  return <pre className="raw-text">{String(entry.value)}</pre>
}

export function StoragePanel() {
  const state = useClient()
  const [stores, setStores] = useState<StoreSummary[]>([])
  const [selectedStore, setSelectedStore] = useState<string | null>(null)
  const [entries, setEntries] = useState<StorageEntry[]>([])
  const [summary, setSummary] = useState<StoreSummary | null>(null)
  const [search, setSearch] = useState('')
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState('')

  const loadStores = useCallback(() => {
    rpc['storage.list']({}).then(setStores, (reason: unknown) => setError(errorMessage(reason)))
  }, [])

  const loadEntries = useCallback((id: string) => {
    rpc['storage.entries']({ id: id }).then(
      (result) => {
        setEntries(result.entries)
        setSummary(result.summary)
        setError(null)
      },
      (reason: unknown) => setError(errorMessage(reason)),
    )
  }, [])

  useEffect(() => {
    setEntries([])
    setSummary(null)
    loadStores()
  }, [state.selected, state.epoch, loadStores])

  useEffect(() => {
    const first = stores[0]
    if (first === undefined) return
    if (selectedStore === null || !stores.some((store) => store.id === selectedStore)) setSelectedStore(first.id)
  }, [stores, selectedStore])

  useEffect(() => {
    if (selectedStore !== null) loadEntries(selectedStore)
  }, [selectedStore, state.epoch, loadEntries])

  useEffect(() => client.onChannel((event) => {
    if (event.type === 'storage.stores') setStores(event.stores)
    if (event.type === 'storage.changed') {
      loadStores()
      if (event.id === selectedStore) loadEntries(event.id)
    }
  }), [selectedStore, loadStores, loadEntries])

  const selectedEntry = entries.find((entry) => entry.key === selectedKey)
  useEffect(() => {
    if (!editing) setDraft(selectedEntry === undefined ? null : draftFor(selectedEntry))
  }, [selectedEntry, editing])

  const visible = useMemo(() => {
    const needle = search.toLowerCase()
    if (needle === '') return entries
    return entries.filter((entry) => entry.key.toLowerCase().includes(needle) || preview(entry).toLowerCase().includes(needle))
  }, [entries, search])

  async function act(action: Promise<unknown>) {
    try {
      await action
      setError(null)
      return true
    } catch (reason) {
      setError(errorMessage(reason))
      return false
    }
  }

  async function save(store: string, current: Draft) {
    let value: string | number | boolean
    if (current.type === 'string') value = compact(current.value)
    else if (current.type === 'boolean') value = current.value === 'true'
    else value = current.value
    if (!(await act(rpc['storage.set']({ id: store, key: current.key, type: current.type, value: value })))) return
    setEditing(false)
    setSelectedKey(current.key)
    loadEntries(store)
  }

  async function remove(store: string, key: string) {
    if (!confirm(`Delete “${key}”?`)) return
    if (!(await act(rpc['storage.remove']({ id: store, key: key })))) return
    setSelectedKey(null)
    setDraft(null)
    loadEntries(store)
  }

  async function clearStore(store: string) {
    if (!confirm(`Delete all ${entries.length} keys in “${store}”? This cannot be undone.`)) return
    if (await act(rpc['storage.clear']({ id: store }))) loadEntries(store)
  }

  async function openStore() {
    const id = openId.trim()
    if (id === '') return
    try {
      setStores(await rpc['storage.open']({ id: id }))
      setSelectedStore(id)
      setOpenId('')
      setError(null)
    } catch (reason) {
      setError(errorMessage(reason))
    }
  }

  return (
    <div className="panel storage-panel">
      <aside className="sidebar">
        <div className="sidebar-title">MMKV stores</div>
        {stores.map((store) => (
          <button
            key={store.id}
            className={`sidebar-item ${store.id === selectedStore ? 'active' : ''}`}
            onClick={() => {
              setSelectedStore(store.id)
              setSelectedKey(null)
              setEditing(false)
            }}
          >
            <span className="store-icon">▤</span>
            <span className="grow">{store.id}</span>
            <span className="v-muted">{store.length}</span>
          </button>
        ))}
        {stores.length === 0 ? <div className="v-muted pad small">No stores yet. A store appears when the app opens it.</div> : null}
        <form className="open-store" onSubmit={(event) => { event.preventDefault(); void openStore() }}>
          <input placeholder="Open a store by ID…" value={openId} onChange={(event) => setOpenId(event.target.value)} />
        </form>
      </aside>
      <section className="main">
        <div className="toolbar">
          <button className="icon-button" title="Refresh" onClick={() => { if (selectedStore !== null) loadEntries(selectedStore) }}>↻</button>
          <input className="filter" placeholder="Filter keys and values" value={search} onChange={(event) => setSearch(event.target.value)} />
          <button
            className="button"
            disabled={selectedStore === null}
            onClick={() => {
              setSelectedKey(null)
              setEditing(true)
              setDraft({ key: '', type: 'string', value: '', isNew: true })
            }}
          >+ Add key</button>
          <button className="button danger" disabled={selectedStore === null || entries.length === 0} onClick={() => { if (selectedStore !== null) void clearStore(selectedStore) }}>Clear store</button>
          <span className="spacer" />
          {summary !== null ? <span className="v-muted">{summary.length} keys · {formatBytes(summary.byteSize)}</span> : null}
        </div>
        {error !== null ? <div className="error-banner">{error}</div> : null}
        <div className={`split ${draft !== null ? 'with-details' : ''}`}>
          <div className="table-wrap">
            <table className="grid">
              <thead>
                <tr><th style={{ width: '28%' }}>Key</th><th style={{ width: 80 }}>Type</th><th>Value</th></tr>
              </thead>
              <tbody>
                {visible.map((entry) => (
                  <tr key={entry.key} className={entry.key === selectedKey ? 'selected' : ''} onClick={() => { setSelectedKey(entry.key); setEditing(false) }}>
                    <td className="mono">{entry.key}</td>
                    <td>
                      <span className={`type-pill ${entry.type}`} title={entry.inferred ? 'Guessed from the stored bytes' : 'Seen in a write'}>
                        {entry.type}{entry.inferred ? '?' : ''}
                      </span>
                    </td>
                    <td className="mono ellipsis">{preview(entry)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {selectedStore !== null && visible.length === 0 ? <div className="empty">{entries.length === 0 ? 'This store is empty.' : 'No keys match.'}</div> : null}
          </div>
          {draft !== null && selectedStore !== null ? (
            <div className="details editor">
              <div className="tabs small">
                <button className="icon-button" onClick={() => { setSelectedKey(null); setEditing(false); setDraft(null) }} title="Close">✕</button>
                <span className="details-title mono">{draft.isNew ? 'New key' : draft.key}</span>
                <span className="spacer" />
                {!editing && selectedEntry !== undefined && selectedEntry.type !== 'buffer' ? <button className="button" onClick={() => setEditing(true)}>Edit</button> : null}
                {!draft.isNew ? <button className="button danger" onClick={() => void remove(selectedStore, draft.key)}>Delete</button> : null}
              </div>
              <div className="details-body">
                {editing ? (
                  <form className="edit-form" onSubmit={(event) => { event.preventDefault(); void save(selectedStore, draft) }}>
                    {draft.isNew ? (
                      <label>Key<input className="mono" autoFocus value={draft.key} onChange={(event) => setDraft({ ...draft, key: event.target.value })} /></label>
                    ) : null}
                    <label>
                      Type
                      <select
                        value={draft.type}
                        onChange={(event) => {
                          const type = storageValueTypeSchema.safeParse(event.target.value)
                          if (type.success) setDraft({ ...draft, type: type.data })
                        }}
                      >
                        <option value="string">string</option>
                        <option value="number">number</option>
                        <option value="boolean">boolean</option>
                      </select>
                    </label>
                    <label className="grow">
                      Value
                      {draft.type === 'boolean' ? (
                        <select value={draft.value === 'true' ? 'true' : 'false'} onChange={(event) => setDraft({ ...draft, value: event.target.value })}>
                          <option value="true">true</option>
                          <option value="false">false</option>
                        </select>
                      ) : (
                        <textarea className="mono" spellCheck={false} value={draft.value} onChange={(event) => setDraft({ ...draft, value: event.target.value })} />
                      )}
                    </label>
                    <div className="row">
                      <button className="button primary" type="submit" disabled={draft.key === ''}>Save</button>
                      <button className="button" type="button" onClick={() => { setEditing(false); if (draft.isNew) setDraft(null) }}>Cancel</button>
                    </div>
                  </form>
                ) : selectedEntry !== undefined ? <EntryValue entry={selectedEntry} /> : null}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  )
}
