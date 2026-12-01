import { useEffect, useState } from 'react'
import { client, rpc, selectedDevice, useClient } from './client'
import { ComponentsPanel } from './panels/Components'
import { ConsolePanel } from './panels/Console'
import { NativeViewsPanel } from './panels/NativeViews'
import { NavigationPanel } from './panels/Navigation'
import { NetworkPanel } from './panels/Network'
import { StoragePanel } from './panels/Storage'

const tabs = [
  { id: 'console', label: 'Console' },
  { id: 'components', label: '⚛ Components' },
  { id: 'native', label: 'Native Views' },
  { id: 'navigation', label: 'Navigation' },
  { id: 'network', label: 'Network' },
  { id: 'storage', label: 'MMKV Storage' },
] as const
type Tab = (typeof tabs)[number]['id']
const tabKey = 'nitro-devtools:tab'

function savedTab(): Tab {
  const saved = localStorage.getItem(tabKey)
  return tabs.find((tab) => tab.id === saved)?.id ?? 'console'
}

function useTheme() {
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const query = matchMedia('(prefers-color-scheme: dark)')
    const listener = (event: MediaQueryListEvent) => setDark(event.matches)
    query.addEventListener('change', listener)
    return () => query.removeEventListener('change', listener)
  }, [])
  return dark ? 'dark' : 'light'
}

function Waiting({ serverConnected }: { serverConnected: boolean }) {
  return (
    <div className="waiting">
      <div className="waiting-card">
        <div className="logo big">◆</div>
        <h2>{serverConnected ? 'Waiting for a React Nitro app' : 'Connecting to the dev server…'}</h2>
        <p>Open a Debug build on a simulator, emulator or device. It connects here through the dev server.</p>
      </div>
    </div>
  )
}

export function App() {
  const state = useClient()
  const theme = useTheme()
  const [tab, setTab] = useState(savedTab)
  // The React DevTools frontend stays mounted after its first visit, so its selection survives tab switches.
  const [componentsVisited, setComponentsVisited] = useState(tab === 'components')
  const device = selectedDevice(state)
  const errors = state.console.filter((entry) => entry.level === 'error').length

  useEffect(() => {
    localStorage.setItem(tabKey, tab)
    if (tab === 'components') setComponentsVisited(true)
  }, [tab])

  useEffect(() => {
    document.title = device === undefined ? 'Nitro DevTools' : `Nitro DevTools · ${device.deviceName}`
  }, [device])

  return (
    <div className={`app theme-${theme}`}>
      <header className="topbar">
        <div className="brand"><span className="logo">◆</span> Nitro DevTools</div>
        <nav className="tabs main-tabs">
          {tabs.map((item) => (
            <button key={item.id} className={`tab ${tab === item.id ? 'active' : ''}`} onClick={() => setTab(item.id)}>
              {item.label}
              {item.id === 'console' && errors > 0 ? <span className="tab-badge">{errors}</span> : null}
            </button>
          ))}
        </nav>
        <span className="spacer" />
        {device?.connected === true ? (
          <button className="button subtle" title="Open the in-app dev menu" onClick={() => rpc['devMenu.toggle']({}).catch(() => {})}>Dev menu</button>
        ) : null}
        <div className="device-picker">
          <span className={`status-dot ${!state.connected ? 'server-down' : device?.connected === true ? 'online' : 'offline'}`} />
          {state.devices.length > 0 ? (
            <select value={state.selected ?? ''} onChange={(event) => client.select(event.target.value)}>
              {state.devices.map((item) => (
                <option key={item.deviceId} value={item.deviceId}>
                  {item.deviceName} · {item.platform === 'ios' ? 'iOS' : 'Android'} {item.systemVersion}{item.connected ? '' : ' (offline)'}
                </option>
              ))}
            </select>
          ) : (
            <span className="v-muted">{state.connected ? 'Waiting for an app…' : 'Connecting…'}</span>
          )}
        </div>
      </header>
      <main className="content">
        {device === undefined ? (
          <Waiting serverConnected={state.connected} />
        ) : (
          <>
            {tab === 'console' ? <ConsolePanel /> : null}
            {tab === 'native' ? <NativeViewsPanel /> : null}
            {tab === 'navigation' ? <NavigationPanel /> : null}
            {tab === 'network' ? <NetworkPanel /> : null}
            {tab === 'storage' ? <StoragePanel /> : null}
            {componentsVisited ? (
              <div className="panel" style={{ display: tab === 'components' ? 'flex' : 'none' }}>
                <ComponentsPanel deviceId={device.deviceId} epoch={state.epoch} connected={device.connected} theme={theme} />
              </div>
            ) : null}
          </>
        )}
      </main>
    </div>
  )
}
