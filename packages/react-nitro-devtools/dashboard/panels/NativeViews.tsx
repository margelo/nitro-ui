import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { z } from 'zod'
import { errorMessage, rpc, useClient } from '../client'

// The JSON that DevInspector.describeViews() returns from Swift and Kotlin.
interface NativeNode {
  type: string
  baseType: string
  frame: [number, number, number, number]
  hidden: boolean
  alpha: number
  props?: Record<string, unknown>
  children?: NativeNode[]
}

const nativeNodeSchema: z.ZodType<NativeNode> = z.lazy(() =>
  z.object({
    type: z.string(),
    baseType: z.string(),
    frame: z.tuple([z.number(), z.number(), z.number(), z.number()]),
    hidden: z.boolean(),
    alpha: z.number(),
    props: z.record(z.string(), z.unknown()).optional(),
    children: z.array(nativeNodeSchema).optional(),
  }),
)

const nativeTreeSchema = z.object({
  platform: z.enum(['ios', 'android']),
  unit: z.enum(['pt', 'px']),
  scale: z.number(),
  windows: z.array(z.object({ key: z.boolean(), root: nativeNodeSchema })),
})
type NativeTree = z.infer<typeof nativeTreeSchema>

interface Row {
  id: string
  node: NativeNode
  depth: number
  parent: string | null
}

function flatten(root: NativeNode): Row[] {
  const rows: Row[] = []
  const visit = (node: NativeNode, id: string, depth: number, parent: string | null) => {
    rows.push({ id: id, node: node, depth: depth, parent: parent })
    for (const [index, child] of (node.children ?? []).entries()) visit(child, `${id}.${index}`, depth + 1, id)
  }
  visit(root, '0', 0, null)
  return rows
}

function shortName(type: string) {
  return type.split('.').pop() ?? type
}

function stringProp(node: NativeNode, name: string) {
  const value = node.props?.[name]
  return typeof value === 'string' ? value : undefined
}

function round(value: number) {
  return Math.round(value * 10) / 10
}

function frameText([x, y, width, height]: NativeNode['frame']) {
  return `${round(x)},${round(y)} ${round(width)}×${round(height)}`
}

function matches(node: NativeNode, needle: string) {
  const values = [node.type, node.baseType, stringProp(node, 'text'), stringProp(node, 'id'), stringProp(node, 'accessibilityIdentifier')]
  return values.some((value) => value?.toLowerCase().includes(needle) === true)
}

function ancestors(byId: Map<string, Row>, id: string) {
  const list: string[] = []
  let parent = byId.get(id)?.parent ?? null
  while (parent !== null) {
    list.push(parent)
    parent = byId.get(parent)?.parent ?? null
  }
  return list
}

function Wireframe({ rows, selected, hovered, onPick, onHover }: {
  rows: Row[]
  selected: string | null
  hovered: string | null
  onPick(id: string): void
  onHover(id: string | null): void
}) {
  const container = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const element = container.current
    if (element === null) return
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry !== undefined) setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const root = rows[0]?.node
  if (root === undefined) return <div className="wireframe" ref={container} />
  const [, , rootWidth, rootHeight] = root.frame
  const scale = rootWidth > 0 && rootHeight > 0 ? Math.min((size.width - 16) / rootWidth, (size.height - 16) / rootHeight) : 0
  const offsetX = (size.width - rootWidth * scale) / 2
  const offsetY = (size.height - rootHeight * scale) / 2
  const drawable = rows.filter((row) => !row.node.hidden && row.node.alpha > 0 && row.node.frame[2] > 0 && row.node.frame[3] > 0)

  // The deepest view under the pointer, as a layout inspector picks it.
  function pick(event: MouseEvent) {
    const element = container.current
    if (element === null || scale <= 0) return undefined
    const bounds = element.getBoundingClientRect()
    const x = (event.clientX - bounds.left - offsetX) / scale
    const y = (event.clientY - bounds.top - offsetY) / scale
    let hit: Row | undefined
    for (const row of drawable) {
      const [left, top, width, height] = row.node.frame
      const inside = x >= left && x <= left + width && y >= top && y <= top + height
      if (inside && (hit === undefined || row.depth >= hit.depth)) hit = row
    }
    return hit
  }

  return (
    <div
      className="wireframe"
      ref={container}
      onClick={(event) => {
        const hit = pick(event)
        if (hit !== undefined) onPick(hit.id)
      }}
      onMouseMove={(event) => onHover(pick(event)?.id ?? null)}
      onMouseLeave={() => onHover(null)}
    >
      {scale > 0 ? drawable.map((row) => {
        const [left, top, width, height] = row.node.frame
        const background = stringProp(row.node, 'backgroundColor')
        const label = stringProp(row.node, 'text')
        const opaque = background !== undefined && !background.endsWith('00')
        return (
          <div
            key={row.id}
            className={`wf-box ${row.id === selected ? 'selected' : ''} ${row.id === hovered ? 'hovered' : ''}`}
            style={{
              left: offsetX + left * scale,
              top: offsetY + top * scale,
              width: width * scale,
              height: height * scale,
              background: opaque ? `${background.slice(0, 7)}66` : undefined,
            }}
          >
            {label !== undefined && height * scale > 7 ? <span className="wf-text" style={{ fontSize: Math.max(7, Math.min(11, height * scale * 0.5)) }}>{label}</span> : null}
          </div>
        )
      }) : null}
    </div>
  )
}

function formatValue(value: unknown) {
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(round(value))
  return JSON.stringify(value)
}

function NodeDetails({ row, tree }: { row: Row | undefined; tree: NativeTree }) {
  if (row === undefined) return <div className="native-details empty">Select a view in the tree or the wireframe.</div>
  const node = row.node
  const [x, y, width, height] = node.frame
  const density = tree.unit === 'px' ? ` = ${round(x / tree.scale)},${round(y / tree.scale)} ${round(width / tree.scale)}×${round(height / tree.scale)} dp` : ''
  return (
    <div className="native-details">
      <table className="kv">
        <tbody>
          <tr><th>Class</th><td>{node.type}</td></tr>
          <tr><th>Built on</th><td>{node.baseType}</td></tr>
          <tr><th>Frame (in window)</th><td>{frameText(node.frame)} {tree.unit}{density}</td></tr>
          <tr><th>Hidden</th><td>{String(node.hidden)}</td></tr>
          <tr><th>Alpha</th><td>{round(node.alpha)}</td></tr>
          <tr><th>Subviews</th><td>{node.children?.length ?? 0}</td></tr>
          {Object.entries(node.props ?? {}).map(([key, value]: [string, unknown]) => (
            <tr key={key}>
              <th>{key}</th>
              <td>
                {typeof value === 'string' && /^#[0-9a-f]{8}$/i.test(value) ? <span className="swatch" style={{ background: value }} /> : null}
                {formatValue(value)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function statusText(tree: NativeTree, views: number, loading: boolean, loadedAt: number | null) {
  const units = tree.unit === 'px' ? `px (density ${tree.scale})` : `pt @${tree.scale}x`
  const toolkit = tree.platform === 'ios' ? 'UIKit' : 'Android views'
  if (loadedAt === null) return `${toolkit} · ${views} views · ${units}`
  const read = loading ? 'refreshing…' : `read ${new Date(loadedAt).toLocaleTimeString([], { hour12: false })}`
  return `${toolkit} · ${views} views · ${units} · ${read}`
}

export function NativeViewsPanel() {
  const state = useClient()
  const [tree, setTree] = useState<NativeTree | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadedAt, setLoadedAt] = useState<number | null>(null)
  const [windowIndex, setWindowIndex] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set())
  const [filter, setFilter] = useState('')
  const [showHidden, setShowHidden] = useState(true)
  const [live, setLive] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    rpc['nativeViews.describe']({})
      .then((json) => {
        setTree(nativeTreeSchema.parse(JSON.parse(json)))
        setLoadedAt(Date.now())
        setError(null)
      })
      .catch((reason: unknown) => setError(errorMessage(reason)))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [state.selected, state.epoch, load])
  useEffect(() => {
    if (!live) return
    const timer = setInterval(load, 1500)
    return () => clearInterval(timer)
  }, [live, load])

  const windows = tree?.windows ?? []
  const current = windows[Math.min(windowIndex, Math.max(windows.length - 1, 0))]
  const rows = useMemo(() => (current === undefined ? [] : flatten(current.root)), [current])
  const byId = useMemo(() => new Map(rows.map((row) => [row.id, row])), [rows])

  const visibleRows = useMemo(() => {
    const needle = filter.trim().toLowerCase()
    // Matches stay in context with their ancestors.
    const shown = new Set<string>()
    if (needle !== '') {
      for (const row of rows) {
        if (!matches(row.node, needle)) continue
        shown.add(row.id)
        for (const id of ancestors(byId, row.id)) shown.add(id)
      }
    }
    const result: Row[] = []
    let skipBelow: number | null = null
    for (const row of rows) {
      if (skipBelow !== null && row.depth > skipBelow) continue
      skipBelow = null
      if (!showHidden && row.node.hidden) {
        skipBelow = row.depth
        continue
      }
      if (needle !== '' && !shown.has(row.id)) continue
      result.push(row)
      if (needle === '' && collapsed.has(row.id)) skipBelow = row.depth
    }
    return result
  }, [rows, byId, filter, collapsed, showHidden])

  function reveal(id: string) {
    setSelected(id)
    setCollapsed((previous) => {
      const next = new Set(previous)
      for (const ancestor of ancestors(byId, id)) next.delete(ancestor)
      return next
    })
    requestAnimationFrame(() => document.getElementById(`native-row-${id}`)?.scrollIntoView({ block: 'nearest' }))
  }

  function toggle(id: string) {
    setCollapsed((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const status = tree === null ? '' : statusText(tree, rows.length, loading, loadedAt)

  return (
    <div className="panel native-panel">
      <div className="toolbar">
        <button className="icon-button" title="Refresh" onClick={load}>↻</button>
        <input className="filter" placeholder="Filter by class, text or ID" value={filter} onChange={(event) => setFilter(event.target.value)} />
        <label className="check"><input type="checkbox" checked={showHidden} onChange={(event) => setShowHidden(event.target.checked)} /> Show hidden views</label>
        <label className="check"><input type="checkbox" checked={live} onChange={(event) => setLive(event.target.checked)} /> Live</label>
        {windows.length > 1 ? (
          <select className="select" value={windowIndex} onChange={(event) => setWindowIndex(Number(event.target.value))}>
            {windows.map((item, index) => <option key={index} value={index}>{shortName(item.root.type)}{item.key ? ' (key)' : ''}</option>)}
          </select>
        ) : null}
        <span className="spacer" />
        <span className="v-muted">{status}</span>
      </div>
      {error !== null ? <div className="error-banner">{error}</div> : null}
      {tree === null ? (
        <div className="empty">{loading ? 'Reading the native view hierarchy…' : 'No native view data yet.'}</div>
      ) : (
        <div className="split with-details">
          <div className="table-wrap native-tree" onMouseLeave={() => setHovered(null)}>
            {visibleRows.map((row) => {
              const node = row.node
              const label = stringProp(node, 'text')
              const base = shortName(node.baseType)
              const hasChildren = (node.children?.length ?? 0) > 0
              const open = !collapsed.has(row.id) || filter !== ''
              return (
                <div
                  key={row.id}
                  id={`native-row-${row.id}`}
                  className={`n-row ${row.id === selected ? 'selected' : ''} ${row.id === hovered ? 'hovered' : ''} ${node.hidden ? 'is-hidden' : ''}`}
                  style={{ paddingLeft: 6 + row.depth * 14 }}
                  onClick={() => setSelected(row.id)}
                  onMouseEnter={() => setHovered(row.id)}
                  title={node.type}
                >
                  <span
                    className={`v-caret ${hasChildren ? '' : 'none'} ${open ? 'open' : ''}`}
                    onClick={(event) => {
                      event.stopPropagation()
                      if (hasChildren) toggle(row.id)
                    }}
                  >▶</span>
                  <span className="n-type">{shortName(node.type)}</span>
                  {base !== shortName(node.type) ? <span className="n-base">{base}</span> : null}
                  <span className="n-frame">{frameText(node.frame)}</span>
                  {label !== undefined ? <span className="n-text">“{label.length > 40 ? `${label.slice(0, 40)}…` : label}”</span> : null}
                  {node.hidden ? <span className="n-flag">hidden</span> : null}
                </div>
              )
            })}
          </div>
          <div className="details native-side">
            <Wireframe rows={rows} selected={selected} hovered={hovered} onPick={reveal} onHover={setHovered} />
            <NodeDetails row={selected === null ? undefined : byId.get(selected)} tree={tree} />
          </div>
        </div>
      )}
    </div>
  )
}
