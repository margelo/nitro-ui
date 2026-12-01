import { useCallback, useEffect, useMemo, useState } from 'react'
import { z } from 'zod'
import type { NavigationAction, NavigationSnapshot, NavigationState } from '../../src/protocol'
import { client, errorMessage, rpc, useClient } from '../client'
import { fromJSON, tryParseJSON, Value } from '../components/Value'

const nodeWidth = 150
const nodeHeight = 44
const columnGap = 90
const rowGap = 26
const pad = 24

const routePayloadSchema = z.object({ name: z.string(), params: z.unknown().optional() })

interface Edge {
  from: string
  to: string
  count: number
}

interface Point {
  x: number
  y: number
}

function time(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour12: false })
}

// Lays screens out left to right by how many steps they are from the first screen.
function layout(routeNames: string[], root: string | undefined, edges: Edge[]) {
  const adjacency = new Map<string, string[]>()
  for (const edge of edges) adjacency.set(edge.from, [...(adjacency.get(edge.from) ?? []), edge.to])
  const depth = new Map<string, number>()
  const start = root ?? routeNames[0]
  if (start !== undefined) {
    depth.set(start, 0)
    const queue = [start]
    for (let name = queue.shift(); name !== undefined; name = queue.shift()) {
      const next = (depth.get(name) ?? 0) + 1
      for (const to of adjacency.get(name) ?? []) {
        if (depth.has(to)) continue
        depth.set(to, next)
        queue.push(to)
      }
    }
  }
  // Screens not reached yet get a column of their own after the furthest one reached.
  const unreachedColumn = Math.max(0, ...depth.values()) + 1
  const columns = new Map<number, string[]>()
  for (const name of routeNames) {
    const column = depth.get(name) ?? unreachedColumn
    columns.set(column, [...(columns.get(column) ?? []), name])
  }
  const positions = new Map<string, Point>()
  let height = 0
  for (const [column, names] of columns) {
    for (const [row, name] of names.entries()) {
      positions.set(name, { x: pad + column * (nodeWidth + columnGap), y: pad + row * (nodeHeight + rowGap) })
    }
    height = Math.max(height, pad * 2 + names.length * (nodeHeight + rowGap))
  }
  const width = pad * 2 + (Math.max(0, ...columns.keys()) + 1) * (nodeWidth + columnGap) - columnGap
  return { positions: positions, width: width, height: height }
}

function edgePath(a: Point, b: Point) {
  if (b.x > a.x) {
    const x1 = a.x + nodeWidth
    const y1 = a.y + nodeHeight / 2
    const x2 = b.x
    const y2 = b.y + nodeHeight / 2
    const bend = (x2 - x1) / 2
    return {
      forward: true,
      path: `M ${x1} ${y1 - 5} C ${x1 + bend} ${y1 - 5}, ${x2 - bend} ${y2 - 5}, ${x2} ${y2 - 5}`,
      labelX: (x1 + x2) / 2,
      labelY: (y1 + y2) / 2 - 10,
    }
  }
  // Back navigation and moves within a column curve below the boxes.
  const x1 = a.x + nodeWidth / 2 + 12
  const y1 = a.y + nodeHeight
  const x2 = b.x + nodeWidth / 2 - 12
  const y2 = b.y + nodeHeight
  const drop = 34 + Math.abs(x1 - x2) * 0.08
  return {
    forward: false,
    path: `M ${x1} ${y1} C ${x1} ${y1 + drop}, ${x2} ${y2 + drop}, ${x2} ${y2}`,
    labelX: (x1 + x2) / 2,
    labelY: Math.max(y1, y2) + drop * 0.75,
  }
}

function nodeMeta(name: string, current: string | undefined, stack: string[], visits: number) {
  if (current === name) return `current · ${visits} visits`
  const position = stack.indexOf(name)
  return position === -1 ? `${visits} visits` : `stack #${position + 1} · ${visits} visits`
}

function Graph({ state, current, actions, selected, onSelect }: {
  state: NavigationState
  current: string | undefined
  actions: NavigationAction[]
  selected: string | null
  onSelect(name: string): void
}) {
  const edges = useMemo(() => {
    const byKey = new Map<string, Edge>()
    for (const action of actions) {
      const { from, to } = action
      if (action.noop || from === undefined || to === undefined || from === to) continue
      const key = `${from}\n${to}`
      byKey.set(key, { from: from, to: to, count: (byKey.get(key)?.count ?? 0) + 1 })
    }
    return [...byKey.values()]
  }, [actions])
  const visits = useMemo(() => {
    const counts = new Map<string, number>()
    for (const action of actions) if (action.to !== undefined && !action.noop) counts.set(action.to, (counts.get(action.to) ?? 0) + 1)
    return counts
  }, [actions])
  const stack = state.routes.map((route) => route.name)
  const stackEdges = new Set(stack.slice(1).map((name, index) => `${stack[index]}\n${name}`))
  const { positions, width, height } = layout(state.routeNames, state.routes[0]?.name, edges)
  const reached = new Set([...edges.flatMap((edge) => [edge.from, edge.to]), ...stack])

  return (
    <svg className="nav-graph" viewBox={`0 0 ${width} ${height}`} width={width} height={height}>
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" className="nav-arrowhead" />
        </marker>
        <marker id="arrow-active" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" className="nav-arrowhead active" />
        </marker>
      </defs>
      {edges.map((edge) => {
        const a = positions.get(edge.from)
        const b = positions.get(edge.to)
        if (a === undefined || b === undefined) return null
        const key = `${edge.from}\n${edge.to}`
        const active = stackEdges.has(key)
        const { forward, path, labelX, labelY } = edgePath(a, b)
        return (
          <g key={key} className={`nav-edge ${active ? 'active' : ''} ${forward ? '' : 'back'}`}>
            <path d={path} markerEnd={`url(#${active ? 'arrow-active' : 'arrow'})`} />
            <text x={labelX} y={labelY} textAnchor="middle">×{edge.count}</text>
          </g>
        )
      })}
      {state.routeNames.map((name) => {
        const position = positions.get(name)
        if (position === undefined) return null
        const classes = [
          'nav-node',
          stack.includes(name) ? 'in-stack' : '',
          current === name ? 'current' : '',
          selected === name ? 'selected' : '',
          reached.has(name) ? '' : 'unvisited',
        ]
        return (
          <g key={name} className={classes.join(' ')} transform={`translate(${position.x}, ${position.y})`} onClick={() => onSelect(name)}>
            <rect width={nodeWidth} height={nodeHeight} rx={10} />
            <text x={nodeWidth / 2} y={19} textAnchor="middle" className="nav-node-name">{name}</text>
            <text x={nodeWidth / 2} y={34} textAnchor="middle" className="nav-node-meta">{nodeMeta(name, current, stack, visits.get(name) ?? 0)}</text>
          </g>
        )
      })}
    </svg>
  )
}

function navigatorLabel(path: string[], state: NavigationState) {
  const screens = state.routeNames.length === 1 ? '1 screen' : `${state.routeNames.length} screens`
  const summary = `${state.type} navigator · ${screens} · ${state.routes.length} on the stack`
  return path.length === 0 ? summary : `${path.join(' › ')} › ${summary}`
}

function routeLabel(action: NavigationAction) {
  const to = action.to ?? (action.noop ? action.from : '…')
  return `${action.from ?? '?'} → ${to ?? '?'}`
}

export function NavigationPanel() {
  const clientState = useClient()
  const [snapshot, setSnapshot] = useState<NavigationSnapshot | null>(null)
  const [actions, setActions] = useState<NavigationAction[]>([])
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [paramsText, setParamsText] = useState('')

  const load = useCallback(() => {
    rpc['navigation.snapshot']({}).then(
      (result) => {
        setSnapshot({ attached: result.attached, state: result.state, path: result.path, current: result.current, canGoBack: result.canGoBack })
        setActions(result.actions)
        setError(result.attached ? null : 'The app has no NavigationContainer mounted yet.')
      },
      (reason: unknown) => setError(errorMessage(reason)),
    )
  }, [])

  useEffect(load, [clientState.selected, clientState.epoch, load])
  useEffect(() => client.onChannel((event) => {
    if (event.type === 'navigation.state') {
      setSnapshot(event.snapshot)
      if (event.snapshot.attached) setError(null)
    }
    if (event.type === 'navigation.action') {
      const action = event.action
      setActions((previous) => [...previous.filter((item) => item.id !== action.id), action].slice(-300))
    }
  }), [])

  const state = snapshot?.state
  // The params a screen was last opened with, to prefill "Navigate to".
  const routeParams = useMemo(() => {
    const latest = new Map<string, unknown>()
    for (const action of actions) {
      const payload = routePayloadSchema.safeParse(action.payload)
      if (payload.success && payload.data.params !== undefined) latest.set(payload.data.name, payload.data.params)
    }
    for (const route of state?.routes ?? []) if (route.params !== undefined) latest.set(route.name, route.params)
    return latest
  }, [actions, state])

  function select(name: string) {
    setSelected(name)
    const params = routeParams.get(name)
    setParamsText(params === undefined ? '' : JSON.stringify(params, null, 2))
  }

  async function act(action: Promise<boolean>) {
    try {
      await action
      setError(null)
    } catch (reason) {
      setError(errorMessage(reason))
    }
  }

  function navigateTo(name: string) {
    if (paramsText.trim() === '') {
      void act(rpc['navigation.navigate']({ name: name }))
      return
    }
    const params = tryParseJSON(paramsText)
    if (params.ok) void act(rpc['navigation.navigate']({ name: name, params: params.value }))
    else setError('Params must be valid JSON')
  }

  const canGoBack = snapshot?.canGoBack === true

  return (
    <div className="panel navigation-panel">
      <div className="toolbar">
        <button className="icon-button" title="Refresh" onClick={load}>↻</button>
        <button className="button" disabled={!canGoBack} onClick={() => void act(rpc['navigation.goBack']({}))}>← Go back</button>
        <button className="button" disabled={!canGoBack} onClick={() => void act(rpc['navigation.popToTop']({}))}>⇤ Pop to top</button>
        <span className="spacer" />
        {state !== undefined ? <span className="v-muted">{navigatorLabel(snapshot?.path ?? [], state)}</span> : null}
      </div>
      {error !== null ? <div className="error-banner">{error}</div> : null}
      {state === undefined ? (
        <div className="empty">No navigation state yet.</div>
      ) : (
        <div className="nav-layout">
          <div className="nav-graph-wrap">
            <Graph state={state} current={snapshot?.current} actions={actions} selected={selected} onSelect={select} />
            <div className="nav-legend v-muted">Filled: current screen · Outlined: on the stack · Arrows: transitions taken (×count) · Dashed: not visited yet. Click a screen to open it.</div>
          </div>
          <div className="nav-side">
            <div className="section-title">Stack</div>
            {state.routes.map((route, index) => (
              <div key={route.key} className={`nav-route ${index === state.index ? 'focused' : ''}`} onClick={() => select(route.name)}>
                <span className="nav-route-index">{index + 1}</span>
                <span className="nav-route-name">{route.name}</span>
                {route.params !== undefined ? <span className="nav-route-params"><Value value={fromJSON(route.params)} /></span> : <span className="v-muted">no params</span>}
              </div>
            ))}
            <div className="section-title">{selected !== null ? `Open “${selected}”` : 'Open a screen'}</div>
            {selected !== null ? (
              <div className="nav-open">
                <label className="v-muted">Params (JSON)</label>
                <textarea className="mono" spellCheck={false} value={paramsText} placeholder="{ }" onChange={(event) => setParamsText(event.target.value)} />
                <button className="button primary" onClick={() => navigateTo(selected)}>Navigate to {selected}</button>
              </div>
            ) : (
              <div className="v-muted pad">Select a screen in the graph or the stack.</div>
            )}
          </div>
          <div className="nav-log">
            <div className="section-title">Actions ({actions.length})</div>
            <table className="grid">
              <thead>
                <tr><th style={{ width: 80 }}>Time</th><th style={{ width: 120 }}>Action</th><th style={{ width: 220 }}>Route</th><th>Payload</th></tr>
              </thead>
              <tbody>
                {[...actions].reverse().map((action) => (
                  <tr key={action.id} className={action.noop ? 'noop' : ''}>
                    <td className="v-muted">{time(action.ts)}</td>
                    <td className="mono">{action.type}{action.noop ? ' (no-op)' : ''}</td>
                    <td>{routeLabel(action)}</td>
                    <td className="mono ellipsis">{action.payload === undefined ? '' : JSON.stringify(action.payload)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {actions.length === 0 ? <div className="empty">Navigate in the app to record actions.</div> : null}
          </div>
        </div>
      )}
    </div>
  )
}
