// The dev server half of Nitro DevTools: relays messages between apps (/devtools/agent) and
// dashboards (/devtools/socket), keeps console and network history per device, and serves the
// dashboard at /devtools/.
import { resolve } from 'node:path'
import type { BunPlugin } from 'bun'
import {
  agentMessageSchema,
  applyNetworkEvent,
  dashboardRequestSchema,
  devToolsPath,
  type AgentCommand,
  type AgentMessage,
  type ConsoleEntry,
  type DashboardEvent,
  type DashboardRequest,
  type DeviceInfo,
  type Hello,
  type NetworkEntry,
} from '../protocol'

const maxConsole = 5000
const maxNetwork = 1000
const rpcTimeout = 15_000
const dashboardDirectory = resolve(import.meta.dir, '../../dashboard')

// react-devtools-inline imports React without declaring it as a peer dependency, so it can find
// the app's React instead. The dashboard and React DevTools must share this package's build.
const sharedReact: BunPlugin = {
  name: 'shared-react',
  setup(build) {
    build.onResolve({ filter: /^(react|react-dom|react-is)(\/.*)?$/ }, (args) => ({ path: Bun.resolveSync(args.path, dashboardDirectory) }))
  },
}

/** One WebSocket, opened by an app or a dashboard. The dev server forwards its events here. */
export interface DevToolsConnection {
  open(send: (message: string) => void, close: () => void): void
  receive(message: string): void
  close(): void
}

/** Handles DevTools requests on the dev server. */
export interface DevTools {
  /**
   * Returns a response for DevTools paths, `'upgraded'` after handing a WebSocket to `upgrade`,
   * or `undefined` for other paths.
   */
  fetch(request: Request, upgrade: (connection: DevToolsConnection) => boolean): Promise<Response | 'upgraded' | undefined>
}

interface Peer {
  send(message: string): void
  close(): void
}

interface Device {
  info: Hello
  agent: Peer | undefined
  connectedAt: number
  console: ConsoleEntry[]
  network: Map<string, NetworkEntry>
  reactFrontend: Dashboard | undefined
  reactConnection: string | undefined
}

interface Dashboard {
  peer: Peer
  deviceId: string | undefined
}

interface PendingCall {
  dashboard: Dashboard
  reqId: number
  deviceId: string
  timer: ReturnType<typeof setTimeout>
}

interface Asset {
  body: Blob
  type: string
}

export function createDevTools(): DevTools {
  const devices = new Map<string, Device>()
  const dashboards = new Set<Dashboard>()
  const pending = new Map<number, PendingCall>()
  let rpcSequence = 0
  let systemSequence = 0
  let dashboardAssets: Promise<Map<string, Asset>> | undefined

  function deviceList(): DeviceInfo[] {
    return [...devices.values()].map((device) => ({ ...device.info, connected: device.agent !== undefined, connectedAt: device.connectedAt }))
  }

  function toDashboard(dashboard: Dashboard, event: DashboardEvent) {
    dashboard.peer.send(JSON.stringify(event))
  }

  function toDashboards(deviceId: string | undefined, event: DashboardEvent) {
    const payload = JSON.stringify(event)
    for (const dashboard of dashboards) {
      if (deviceId === undefined || dashboard.deviceId === deviceId) dashboard.peer.send(payload)
    }
  }

  function toAgent(device: Device, command: AgentCommand) {
    device.agent?.send(JSON.stringify(command))
  }

  function pushConsole(device: Device, entry: ConsoleEntry) {
    device.console.push(entry)
    if (device.console.length > maxConsole) device.console.splice(0, device.console.length - maxConsole)
  }

  function systemEntry(text: string, session: string): ConsoleEntry {
    systemSequence += 1
    return { id: `system-${systemSequence}`, level: 'system', ts: Date.now(), args: [{ t: 'string', v: text }], session: session }
  }

  function detachReact(device: Device, dashboard: Dashboard, connection?: string) {
    if (device.reactFrontend !== dashboard) return
    if (connection !== undefined && connection !== device.reactConnection) return
    device.reactFrontend = undefined
    device.reactConnection = undefined
    toAgent(device, { type: 'react.disconnect' })
  }

  function failPending(deviceId: string, reason: string) {
    for (const [id, call] of pending) {
      if (call.deviceId !== deviceId) continue
      clearTimeout(call.timer)
      pending.delete(id)
      toDashboard(call.dashboard, { type: 'rpc.result', reqId: call.reqId, ok: false, error: reason })
    }
  }

  function hello(peer: Peer, info: Hello): Device {
    const existing = devices.get(info.deviceId)
    if (existing === undefined) {
      const device: Device = {
        info: info,
        agent: peer,
        connectedAt: Date.now(),
        console: [],
        network: new Map(),
        reactFrontend: undefined,
        reactConnection: undefined,
      }
      pushConsole(device, systemEntry(`Connected to ${info.deviceName}`, info.sessionId))
      devices.set(info.deviceId, device)
      toDashboards(undefined, { type: 'devices', devices: deviceList() })
      return device
    }
    // A reload starts a new session on the same device. History stays, like Chrome's "Preserve log".
    const reloaded = existing.info.sessionId !== info.sessionId
    if (existing.agent !== undefined && existing.agent !== peer) existing.agent.close()
    existing.agent = peer
    existing.info = info
    existing.connectedAt = Date.now()
    existing.reactFrontend = undefined
    existing.reactConnection = undefined
    const entry = systemEntry(reloaded ? 'App reloaded' : 'Reconnected', info.sessionId)
    pushConsole(existing, entry)
    toDashboards(info.deviceId, { type: 'console', deviceId: info.deviceId, entry: entry })
    toDashboards(info.deviceId, { type: 'session', deviceId: info.deviceId, session: info.sessionId })
    toDashboards(undefined, { type: 'devices', devices: deviceList() })
    return existing
  }

  function fromAgent(device: Device, message: AgentMessage) {
    const deviceId = device.info.deviceId
    const session = device.info.sessionId
    switch (message.type) {
      case 'hello':
        return
      case 'console': {
        const entry: ConsoleEntry = { ...message.data, id: `${session}:${message.data.id}`, session: session }
        pushConsole(device, entry)
        toDashboards(deviceId, { type: 'console', deviceId: deviceId, entry: entry })
        return
      }
      case 'network': {
        applyNetworkEvent(device.network, session, message.data)
        if (device.network.size > maxNetwork) {
          const oldest = device.network.keys().next()
          if (oldest.done !== true) device.network.delete(oldest.value)
        }
        toDashboards(deviceId, { type: 'network', deviceId: deviceId, session: session, event: message.data })
        return
      }
      case 'rpc.result': {
        const call = pending.get(message.data.id)
        if (call === undefined) return
        pending.delete(message.data.id)
        clearTimeout(call.timer)
        toDashboard(call.dashboard, {
          type: 'rpc.result',
          reqId: call.reqId,
          ok: message.data.ok,
          value: message.data.value,
          error: message.data.error,
        })
        return
      }
      case 'react': {
        const frontend = device.reactFrontend
        if (frontend !== undefined && message.data.connection === device.reactConnection) {
          toDashboard(frontend, { type: 'react.message', deviceId: deviceId, connection: message.data.connection, message: message.data.message })
        }
        return
      }
      case 'storage.stores':
        toDashboards(deviceId, { type: 'storage.stores', deviceId: deviceId, stores: message.data })
        return
      case 'storage.changed':
        toDashboards(deviceId, { type: 'storage.changed', deviceId: deviceId, id: message.data.id })
        return
      case 'navigation.state':
        toDashboards(deviceId, { type: 'navigation.state', deviceId: deviceId, snapshot: message.data })
        return
      case 'navigation.action':
        toDashboards(deviceId, { type: 'navigation.action', deviceId: deviceId, action: message.data })
    }
  }

  function agentConnection(): DevToolsConnection {
    let peer: Peer | undefined
    let device: Device | undefined
    return {
      open(send, close) {
        peer = { send: send, close: close }
      },
      receive(text) {
        if (peer === undefined) return
        let json: unknown
        try {
          json = JSON.parse(text)
        } catch {
          return
        }
        // The agent batches messages into arrays.
        const items: unknown[] = Array.isArray(json) ? json : [json]
        for (const item of items) {
          const parsed = agentMessageSchema.safeParse(item)
          if (!parsed.success) continue
          const message = parsed.data
          if (message.type === 'hello') device = hello(peer, message.data)
          else if (device !== undefined && device.agent === peer) fromAgent(device, message)
        }
      },
      close() {
        if (device === undefined || device.agent !== peer) return
        device.agent = undefined
        failPending(device.info.deviceId, 'The app disconnected')
        toDashboards(undefined, { type: 'devices', devices: deviceList() })
      },
    }
  }

  function fromDashboard(dashboard: Dashboard, request: DashboardRequest) {
    switch (request.type) {
      case 'select': {
        const previous = dashboard.deviceId === undefined ? undefined : devices.get(dashboard.deviceId)
        if (previous !== undefined && previous.info.deviceId !== request.deviceId) detachReact(previous, dashboard)
        dashboard.deviceId = request.deviceId
        const device = devices.get(request.deviceId)
        if (device === undefined) return
        toDashboard(dashboard, {
          type: 'snapshot',
          deviceId: request.deviceId,
          session: device.info.sessionId,
          console: device.console,
          network: [...device.network.values()],
        })
        return
      }
      case 'clear': {
        const device = devices.get(request.deviceId)
        if (device === undefined) return
        if (request.what === 'console') device.console = []
        else device.network.clear()
        return
      }
      case 'rpc': {
        const device = devices.get(request.deviceId)
        if (device?.agent === undefined) {
          toDashboard(dashboard, { type: 'rpc.result', reqId: request.reqId, ok: false, error: 'The app is not connected' })
          return
        }
        rpcSequence += 1
        const id = rpcSequence
        const timer = setTimeout(() => {
          pending.delete(id)
          toDashboard(dashboard, { type: 'rpc.result', reqId: request.reqId, ok: false, error: `${request.method} timed out` })
        }, rpcTimeout)
        pending.set(id, { dashboard: dashboard, reqId: request.reqId, deviceId: request.deviceId, timer: timer })
        toAgent(device, { type: 'rpc.call', id: id, method: request.method, params: request.params })
        return
      }
      case 'react.subscribe': {
        const device = devices.get(request.deviceId)
        if (device === undefined) return
        const previous = device.reactFrontend
        if (previous !== undefined && previous !== dashboard) toDashboard(previous, { type: 'react.replaced', deviceId: request.deviceId })
        device.reactFrontend = dashboard
        device.reactConnection = request.connection
        // The app starts a fresh backend for every frontend, which sends the whole tree.
        toAgent(device, { type: 'react.connect', connection: request.connection })
        return
      }
      case 'react.unsubscribe': {
        const device = devices.get(request.deviceId)
        if (device !== undefined) detachReact(device, dashboard, request.connection)
        return
      }
      case 'react.message': {
        const device = devices.get(request.deviceId)
        if (device !== undefined && device.reactFrontend === dashboard && device.reactConnection === request.connection) {
          toAgent(device, { type: 'react.message', connection: request.connection, message: request.message })
        }
      }
    }
  }

  function dashboardConnection(): DevToolsConnection {
    let dashboard: Dashboard | undefined
    return {
      open(send, close) {
        dashboard = { peer: { send: send, close: close }, deviceId: undefined }
        dashboards.add(dashboard)
        toDashboard(dashboard, { type: 'devices', devices: deviceList() })
      },
      receive(text) {
        if (dashboard === undefined) return
        let json: unknown
        try {
          json = JSON.parse(text)
        } catch {
          return
        }
        const parsed = dashboardRequestSchema.safeParse(json)
        if (parsed.success) fromDashboard(dashboard, parsed.data)
      },
      close() {
        if (dashboard === undefined) return
        dashboards.delete(dashboard)
        for (const device of devices.values()) detachReact(device, dashboard)
        for (const [id, call] of pending) {
          if (call.dashboard !== dashboard) continue
          clearTimeout(call.timer)
          pending.delete(id)
        }
      },
    }
  }

  // Bundled in memory on first use, so `react-nitro start` stays fast and nothing needs a build step.
  async function buildDashboard() {
    const entry = resolve(dashboardDirectory, 'index.html')
    const result = await Bun.build({ entrypoints: [entry], target: 'browser', minify: true, plugins: [sharedReact] })
    if (!result.success) throw new AggregateError(result.logs, 'Could not build the DevTools dashboard')
    const assets = new Map<string, Asset>()
    for (const output of result.outputs) {
      const name = output.path.replace(/^\.\//, '')
      assets.set(name === 'index.html' ? '' : name, { body: output, type: output.type })
    }
    return assets
  }

  async function serveDashboard(name: string) {
    dashboardAssets ??= buildDashboard()
    let assets: Map<string, Asset>
    try {
      assets = await dashboardAssets
    } catch (error) {
      dashboardAssets = undefined
      return new Response(error instanceof Error ? error.message : String(error), { status: 500 })
    }
    const asset = assets.get(name)
    if (asset === undefined) return new Response('Not found', { status: 404 })
    return new Response(asset.body, { headers: { 'Content-Type': asset.type } })
  }

  return {
    async fetch(request, upgrade) {
      const url = new URL(request.url)
      if (url.pathname === devToolsPath) return Response.redirect(`${devToolsPath}/`, 302)
      if (!url.pathname.startsWith(`${devToolsPath}/`)) return undefined
      const name = url.pathname.slice(devToolsPath.length + 1)
      if (name === 'agent' || name === 'socket') {
        const connection = name === 'agent' ? agentConnection() : dashboardConnection()
        return upgrade(connection) ? 'upgraded' : new Response('WebSocket upgrade failed', { status: 400 })
      }
      return serveDashboard(name)
    },
  }
}
