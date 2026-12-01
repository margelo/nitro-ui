import { Platform } from 'react-nitro-core'
import { DevBundles, DevInspector } from 'react-nitro-dev'
import { WebSocket } from 'react-nitro-networking'
import { agentCommandSchema, devToolsPath, type AgentCommand, type AgentMessage, type Hello, type RPCMethod } from '../protocol'

const maxQueue = 3000
const maxFrame = 512 * 1024
const flushDelay = 30

type CommandListener = (command: AgentCommand) => void
/** Receives unvalidated params; each handler parses them with its method's schema from `rpcParams`. */
type RPCHandler = (params: unknown) => unknown
const handlers = new Map<RPCMethod, RPCHandler>()
const commandListeners = new Set<CommandListener>()
const connectionListeners = new Set<(connected: boolean) => void>()

let socket: WebSocket | undefined
let open = false
let queue: AgentMessage[] = []
let flushTimer: ReturnType<typeof setTimeout> | undefined
let reconnectTimer: ReturnType<typeof setTimeout> | undefined
let attempts = 0
// Nitro WebSockets keep message order only between awaited sends.
let sendChain = Promise.resolve()

function randomId() {
  return Math.random().toString(36).slice(2, 10)
}

function describeDevice() {
  try {
    return DevInspector.getDevice()
  } catch {
    // A native build from before DevInspector existed.
    return { id: randomId(), name: Platform.OS, systemVersion: '' }
  }
}

const serverURL = DevBundles.getServerURL()
const device = describeDevice()

/** Identifies this runtime to the dev server. A reload starts a new session on the same device. */
export const hello: Hello = {
  deviceId: device.id,
  deviceName: device.name,
  systemVersion: device.systemVersion,
  platform: Platform.OS,
  sessionId: randomId(),
  startedAt: Date.now(),
}

/** Queues a message for the dashboard. Volatile messages are dropped while disconnected. */
export function send(message: AgentMessage, volatile = false) {
  if (volatile && !open) return
  queue.push(message)
  if (queue.length > maxQueue) queue.splice(0, queue.length - maxQueue)
  if (open && flushTimer === undefined) flushTimer = setTimeout(flush, flushDelay)
}

function write(target: WebSocket, payload: string) {
  sendChain = sendChain.then(() => target.send(payload)).catch(() => {})
}

// Batches messages into frames, splitting large batches so no frame gets too big.
function flush() {
  flushTimer = undefined
  const target = socket
  if (target === undefined || !open || queue.length === 0) return
  const messages = queue
  queue = []
  let frame: string[] = []
  let size = 0
  for (const message of messages) {
    let json: string
    try {
      json = JSON.stringify(message)
    } catch {
      continue
    }
    if (size + json.length > maxFrame && frame.length > 0) {
      write(target, `[${frame.join(',')}]`)
      frame = []
      size = 0
    }
    frame.push(json)
    size += json.length
  }
  if (frame.length > 0) write(target, `[${frame.join(',')}]`)
}

/** Registers a method the dashboard can call. */
export function registerRPC(method: RPCMethod, handler: RPCHandler) {
  handlers.set(method, handler)
}

export function onCommand(listener: CommandListener) {
  commandListeners.add(listener)
}

export function onConnectionChange(listener: (connected: boolean) => void) {
  connectionListeners.add(listener)
}

async function call(id: number, method: RPCMethod, params: unknown) {
  const handler = handlers.get(method)
  try {
    if (handler === undefined) throw new Error(`The app does not handle ${method}`)
    const value = await handler(params)
    send({ type: 'rpc.result', data: { id: id, ok: true, value: value } })
  } catch (error) {
    send({ type: 'rpc.result', data: { id: id, ok: false, error: error instanceof Error ? error.message : String(error) } })
  }
}

function receive(text: string) {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return
  }
  const parsed = agentCommandSchema.safeParse(json)
  if (!parsed.success) return
  const command = parsed.data
  if (command.type === 'rpc.call') {
    void call(command.id, command.method, command.params)
    return
  }
  for (const listener of commandListeners) listener(command)
}

function setOpen(value: boolean) {
  if (open === value) return
  open = value
  for (const listener of connectionListeners) listener(value)
}

function scheduleReconnect() {
  if (reconnectTimer !== undefined) return
  const delay = Math.min(1000 * 2 ** attempts, 5000)
  attempts += 1
  reconnectTimer = setTimeout(() => {
    reconnectTimer = undefined
    connect()
  }, delay)
}

function connect() {
  let next: WebSocket
  try {
    next = new WebSocket(`${serverURL.replace(/^http/, 'ws')}${devToolsPath}/agent`)
  } catch {
    scheduleReconnect()
    return
  }
  socket = next
  sendChain = Promise.resolve()
  const subscriptions = [
    next.addOnOpenedListener(() => {
      if (socket !== next) return
      attempts = 0
      write(next, JSON.stringify([{ type: 'hello', data: hello } satisfies AgentMessage]))
      setOpen(true)
      flush()
    }),
    next.addOnMessageReceivedListener((data) => {
      if (socket === next && typeof data === 'string') receive(data)
    }),
    next.addOnErrorListener(() => {}),
    next.addOnClosedListener(() => {
      for (const subscription of subscriptions) subscription.remove()
      if (socket !== next) return
      socket = undefined
      setOpen(false)
      scheduleReconnect()
    }),
  ]
}

export function startTransport() {
  connect()
}
