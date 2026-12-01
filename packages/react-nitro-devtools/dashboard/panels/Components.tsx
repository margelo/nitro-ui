import { useEffect, useState, type ComponentType } from 'react'
import { createBridge, createStore, initialize, type DevToolsProps, type FrontendBridge, type SourceLocation } from 'react-devtools-inline/frontend'
import { client } from '../client'
import { openInEditor, symbolicate } from './Console'

interface Session {
  connection: string
  DevTools: ComponentType<DevToolsProps>
  bridge: FrontendBridge
  listeners: Set<(message: unknown) => void>
}

// React DevTools gives a component's location in the app bundle; the dev server's source maps
// turn it into a file the editor can open.
function viewSource([name, url, line, column]: SourceLocation) {
  void symbolicate(`Error\n    at ${name === '' ? 'anonymous' : name} (${url}:${line}:${column})`).then((frames) => {
    const location = frames?.find((frame) => frame.editorLocation !== null)?.editorLocation
    if (location !== undefined && location !== null) openInEditor(location)
  })
}

// One frontend per app backend. Its connection ID keeps messages still in flight from an earlier
// backend out of a new store.
function createSession(deviceId: string): Session {
  const connection = crypto.randomUUID()
  const listeners = new Set<(message: unknown) => void>()
  const bridge = createBridge(window, {
    listen(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    send(event, payload) {
      client.send({ type: 'react.message', deviceId: deviceId, connection: connection, message: { event: event, payload: payload } })
    },
  })
  const store = createStore(bridge, {
    supportsReloadAndProfile: false,
    supportsTimeline: false,
    supportsTraceUpdates: false,
    supportsNativeInspection: false,
    supportsClickToInspect: false,
  })
  return { connection: connection, DevTools: initialize(window, { bridge: bridge, store: store }), bridge: bridge, listeners: listeners }
}

function DevToolsSession({ deviceId, theme }: { deviceId: string; theme: 'light' | 'dark' }) {
  const [session] = useState(() => createSession(deviceId))

  useEffect(() => {
    const off = client.onReact((connection, message) => {
      if (connection === session.connection) for (const listener of session.listeners) listener(message)
    })
    // The frontend is ready, so the app can start a backend and send the whole tree.
    client.send({ type: 'react.subscribe', deviceId: deviceId, connection: session.connection })
    return () => {
      off()
      client.send({ type: 'react.unsubscribe', deviceId: deviceId, connection: session.connection })
      // Shut down once React has unmounted this tree; its cleanups still use the bridge.
      setTimeout(() => session.bridge.shutdown(), 0)
    }
  }, [session, deviceId])

  const { DevTools } = session
  return <DevTools browserTheme={theme} showTabBar viewElementSourceFunction={viewSource} canViewElementSourceFunction={() => true} />
}

export function ComponentsPanel({ deviceId, epoch, connected, theme }: { deviceId: string; epoch: number; connected: boolean; theme: 'light' | 'dark' }) {
  const [replaced, setReplaced] = useState(false)
  // Bumping this rebuilds the frontend, to take the tree back from another window.
  const [attempt, setAttempt] = useState(0)

  useEffect(() => client.onReactReplaced(() => setReplaced(true)), [])
  useEffect(() => setReplaced(false), [deviceId, epoch, attempt])

  if (!connected) return <div className="empty">The app is disconnected. Components appear when it reconnects.</div>
  if (replaced) {
    return (
      <div className="empty">
        Another DevTools window is inspecting this app.{' '}
        <button className="link" onClick={() => setAttempt(attempt + 1)}>Inspect here instead</button>
      </div>
    )
  }
  return (
    <div className="react-devtools">
      <DevToolsSession key={`${deviceId}:${epoch}:${attempt}`} deviceId={deviceId} theme={theme} />
    </div>
  )
}
