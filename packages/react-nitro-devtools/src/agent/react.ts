/// <reference path="../types/react-devtools-core.d.ts" />
import { connectWithCustomMessagingProtocol, initialize, type BridgeMessage } from 'react-devtools-core'
import { onCommand, onConnectionChange, send } from './transport'

type Listener = (message: BridgeMessage) => void

interface Backend {
  connection: string
  listeners: Set<Listener>
  detach: (() => void) | undefined
}

let backend: Backend | undefined

function disconnect() {
  const current = backend
  backend = undefined
  if (current === undefined) return
  // The agent shuts down when its frontend says so, which also detaches it from the hook.
  for (const listener of [...current.listeners]) {
    try {
      listener({ event: 'shutdown' })
    } catch {}
  }
  current.detach?.()
}

// Each dashboard frontend gets its own backend, tagged with the frontend's connection ID so
// messages still in flight from an earlier backend never reach it.
function connect(connection: string) {
  disconnect()
  const listeners = new Set<Listener>()
  const next: Backend = { connection: connection, listeners: listeners, detach: undefined }
  backend = next
  next.detach = connectWithCustomMessagingProtocol({
    onSubscribe: (listener) => listeners.add(listener),
    onUnsubscribe: (listener) => listeners.delete(listener),
    onMessage: (event, payload) => {
      if (backend === next) send({ type: 'react', data: { connection: connection, message: { event: event, payload: payload } } }, true)
    },
    isReloadAndProfileSupported: false,
  })
}

/** Installs React DevTools' global hook. The dev client calls this before React Refresh and the app load. */
export function installReact() {
  initialize()
  onCommand((command) => {
    if (command.type === 'react.connect') connect(command.connection)
    else if (command.type === 'react.disconnect') disconnect()
    else if (command.type === 'react.message' && backend?.connection === command.connection) {
      for (const listener of [...backend.listeners]) listener(command.message)
    }
  })
  onConnectionChange((connected) => {
    if (!connected) disconnect()
  })
}
