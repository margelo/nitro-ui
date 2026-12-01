import { useSyncExternalStore } from 'react'
import type { z } from 'zod'
import {
  applyNetworkEvent,
  dashboardEventSchema,
  devToolsPath,
  rpcResults,
  type ConsoleEntry,
  type DashboardEvent,
  type DashboardRequest,
  type DeviceInfo,
  type NetworkEntry,
  type ReactMessage,
  type RPCMethod,
  type RPCParams,
  type RPCResult,
} from '../src/protocol'

type ChannelEvent = Extract<DashboardEvent, { type: 'storage.stores' | 'storage.changed' | 'navigation.state' | 'navigation.action' }>
type ChannelListener = (event: ChannelEvent) => void
type ReactListener = (connection: string, message: ReactMessage) => void

const maxConsole = 5000
const selectedKey = 'nitro-devtools:device'
const preserveKey = 'nitro-devtools:preserve'

export interface ClientState {
  connected: boolean
  devices: DeviceInfo[]
  selected: string | null
  /** Bumps whenever the selected app starts a new runtime or reconnects, so panels reload. */
  epoch: number
  console: ConsoleEntry[]
  network: NetworkEntry[]
  preserveLog: boolean
}

interface PendingCall {
  resolve(value: unknown): void
  reject(error: Error): void
}

class DevToolsClient {
  private socket: WebSocket | null = null
  private listeners = new Set<() => void>()
  private channelListeners = new Set<ChannelListener>()
  private reactListeners = new Set<ReactListener>()
  private replacedListeners = new Set<() => void>()
  private pending = new Map<number, PendingCall>()
  private requestSequence = 0
  private networkMap = new Map<string, NetworkEntry>()
  private notifyScheduled = false
  private retry = 0

  state: ClientState = {
    connected: false,
    devices: [],
    selected: localStorage.getItem(selectedKey),
    epoch: 0,
    console: [],
    network: [],
    preserveLog: localStorage.getItem(preserveKey) !== 'false',
  }

  constructor() {
    this.connect()
  }

  private connect() {
    const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
    const socket = new WebSocket(`${protocol}://${location.host}${devToolsPath}/socket`)
    this.socket = socket
    socket.onopen = () => {
      this.retry = 0
      this.update({ connected: true })
      if (this.state.selected !== null) this.send({ type: 'select', deviceId: this.state.selected })
    }
    socket.onmessage = (message) => {
      if (typeof message.data !== 'string') return
      let json: unknown
      try {
        json = JSON.parse(message.data)
      } catch {
        return
      }
      const parsed = dashboardEventSchema.safeParse(json)
      if (parsed.success) this.receive(parsed.data)
    }
    socket.onclose = () => {
      if (this.socket !== socket) return
      this.socket = null
      for (const call of this.pending.values()) call.reject(new Error('Lost the connection to the dev server'))
      this.pending.clear()
      this.update({ connected: false })
      this.retry += 1
      setTimeout(() => this.connect(), Math.min(500 * 2 ** this.retry, 4000))
    }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = () => this.state

  private update(patch: Partial<ClientState>) {
    this.state = { ...this.state, ...patch }
    this.emit()
  }

  // Console and network events arrive in bursts; render once per frame.
  private scheduleNotify() {
    if (this.notifyScheduled) return
    this.notifyScheduled = true
    requestAnimationFrame(() => {
      this.notifyScheduled = false
      this.state = { ...this.state, network: [...this.networkMap.values()] }
      this.emit()
    })
  }

  private emit() {
    for (const listener of this.listeners) listener()
  }

  send(request: DashboardRequest) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(request))
  }

  private receive(event: DashboardEvent) {
    switch (event.type) {
      case 'devices': {
        const selected = this.state.selected
        const had = this.state.devices.some((device) => device.deviceId === selected)
        const has = event.devices.some((device) => device.deviceId === selected)
        this.update({ devices: event.devices })
        if (!has) {
          // Keep a remembered device selected until it connects, unless another one is here.
          const fallback = event.devices.find((device) => device.connected) ?? event.devices[0]
          if (fallback !== undefined) this.select(fallback.deviceId)
        } else if (!had && selected !== null) {
          this.send({ type: 'select', deviceId: selected })
        }
        return
      }
      case 'snapshot':
        if (event.deviceId !== this.state.selected) return
        this.networkMap = new Map(event.network.map((entry) => [entry.id, entry]))
        this.update({ console: event.console, network: [...this.networkMap.values()], epoch: this.state.epoch + 1 })
        return
      case 'session':
        if (event.deviceId !== this.state.selected) return
        if (this.state.preserveLog) {
          this.update({ epoch: this.state.epoch + 1 })
        } else {
          this.networkMap.clear()
          const console = this.state.console.filter((entry) => entry.session === event.session)
          this.update({ console: console, network: [], epoch: this.state.epoch + 1 })
        }
        return
      case 'console': {
        if (event.deviceId !== this.state.selected) return
        const kept = this.state.console.length >= maxConsole ? this.state.console.slice(1 - maxConsole) : this.state.console
        this.state = { ...this.state, console: [...kept, event.entry] }
        this.scheduleNotify()
        return
      }
      case 'network':
        if (event.deviceId !== this.state.selected) return
        applyNetworkEvent(this.networkMap, event.session, event.event)
        this.scheduleNotify()
        return
      case 'rpc.result': {
        const call = this.pending.get(event.reqId)
        if (call === undefined) return
        this.pending.delete(event.reqId)
        if (event.ok) call.resolve(event.value)
        else call.reject(new Error(event.error ?? 'The request failed'))
        return
      }
      case 'react.message':
        if (event.deviceId !== this.state.selected) return
        for (const listener of this.reactListeners) listener(event.connection, event.message)
        return
      case 'react.replaced':
        for (const listener of this.replacedListeners) listener()
        return
      default:
        if (event.deviceId !== this.state.selected) return
        for (const listener of this.channelListeners) listener(event)
    }
  }

  select(deviceId: string) {
    localStorage.setItem(selectedKey, deviceId)
    this.networkMap.clear()
    this.update({ selected: deviceId, console: [], network: [] })
    this.send({ type: 'select', deviceId: deviceId })
  }

  setPreserveLog(preserveLog: boolean) {
    localStorage.setItem(preserveKey, String(preserveLog))
    this.update({ preserveLog: preserveLog })
  }

  clear(what: 'console' | 'network') {
    const deviceId = this.state.selected
    if (deviceId === null) return
    this.send({ type: 'clear', deviceId: deviceId, what: what })
    if (what === 'console') {
      this.update({ console: [] })
    } else {
      this.networkMap.clear()
      this.update({ network: [] })
    }
  }

  /** Adds a row that exists only in this dashboard, such as an evaluated command. */
  addLocalConsole(entry: ConsoleEntry) {
    this.update({ console: [...this.state.console, entry] })
  }

  call(method: RPCMethod, params: unknown): Promise<unknown> {
    const deviceId = this.state.selected
    if (deviceId === null) return Promise.reject(new Error('No app is selected'))
    if (this.socket?.readyState !== WebSocket.OPEN) return Promise.reject(new Error('Not connected to the dev server'))
    this.requestSequence += 1
    const reqId = this.requestSequence
    return new Promise((resolve, reject) => {
      this.pending.set(reqId, { resolve: resolve, reject: reject })
      this.send({ type: 'rpc', reqId: reqId, deviceId: deviceId, method: method, params: params })
    })
  }

  onChannel(listener: ChannelListener) {
    this.channelListeners.add(listener)
    return () => {
      this.channelListeners.delete(listener)
    }
  }

  onReact(listener: ReactListener) {
    this.reactListeners.add(listener)
    return () => {
      this.reactListeners.delete(listener)
    }
  }

  onReactReplaced(listener: () => void) {
    this.replacedListeners.add(listener)
    return () => {
      this.replacedListeners.delete(listener)
    }
  }
}

export const client = new DevToolsClient()

// Validates each result against the method's schema before handing it to a panel.
function method<Method extends RPCMethod>(name: Method, result: z.ZodType<RPCResult<Method>>) {
  return async (params: RPCParams<Method>) => result.parse(await client.call(name, params))
}

/** Calls into the selected app. */
export const rpc = {
  'console.eval': method('console.eval', rpcResults['console.eval']),
  'storage.list': method('storage.list', rpcResults['storage.list']),
  'storage.open': method('storage.open', rpcResults['storage.open']),
  'storage.entries': method('storage.entries', rpcResults['storage.entries']),
  'storage.set': method('storage.set', rpcResults['storage.set']),
  'storage.remove': method('storage.remove', rpcResults['storage.remove']),
  'storage.clear': method('storage.clear', rpcResults['storage.clear']),
  'nativeViews.describe': method('nativeViews.describe', rpcResults['nativeViews.describe']),
  'navigation.snapshot': method('navigation.snapshot', rpcResults['navigation.snapshot']),
  'navigation.navigate': method('navigation.navigate', rpcResults['navigation.navigate']),
  'navigation.goBack': method('navigation.goBack', rpcResults['navigation.goBack']),
  'navigation.popToTop': method('navigation.popToTop', rpcResults['navigation.popToTop']),
  'devMenu.toggle': method('devMenu.toggle', rpcResults['devMenu.toggle']),
} satisfies { [Method in RPCMethod]: (params: RPCParams<Method>) => Promise<RPCResult<Method>> }

export function useClient() {
  return useSyncExternalStore(client.subscribe, client.getSnapshot)
}

export function selectedDevice(state: ClientState) {
  return state.devices.find((device) => device.deviceId === state.selected)
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}
