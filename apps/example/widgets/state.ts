import { MMKV } from 'nitro-mmkv'
import { Widgets, type WidgetEntityOption } from 'nitro-ui-widgets'

export interface InteractiveState {
  count: number
  enabled: boolean
  note: string
  mmkvCount: number
}

export interface NetworkConfig {
  url: string
}

export interface PulseState {
  taps: number
}

export interface QuietModeState {
  quiet: boolean
}

export interface DynamicProjectOption {
  value: string
  title: string
}

export const defaultNetworkURL = 'http://127.0.0.1:9876/get'

export const dynamicProjectOptionSets: ReadonlyArray<ReadonlyArray<DynamicProjectOption>> = [
  [
    { value: 'nitro-ui', title: 'NitroUI Core' },
    { value: 'widgets', title: 'Widgets SDK' },
    { value: 'renderer', title: 'Native Renderer' },
  ],
  [
    { value: 'ios', title: 'iOS Extension' },
    { value: 'android', title: 'Android Glance' },
    { value: 'controls', title: 'Control Center' },
  ],
]

export const workspaceEntityOptions: ReadonlyArray<WidgetEntityOption> = [
  {
    id: 'ws-core',
    title: 'Nitro Core Team',
    subtitle: 'Pro Plan · 12 members',
    image: 'bolt.shield.fill',
    fields: { tier: 'pro', members: 12, active: true },
  },
  {
    id: 'ws-mobile',
    title: 'Mobile Widgets',
    subtitle: 'Enterprise · 28 members',
    image: 'square.grid.2x2.fill',
    fields: { tier: 'enterprise', members: 28, active: true },
  },
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

let cachedStorage: MMKV | undefined

export function getSharedWidgetMMKV(): MMKV {
  if (cachedStorage === undefined) {
    cachedStorage = new MMKV({ id: 'example-widgets', appGroup: Widgets.appGroup })
  }
  return cachedStorage
}

export function readMMKVCounter(): number {
  const value = getSharedWidgetMMKV().getNumber('counter')
  if (value === undefined || Number.isFinite(value) === false) return 0
  return Math.trunc(value)
}

export function writeMMKVCounter(value: number): number {
  const next = Math.trunc(value)
  getSharedWidgetMMKV().set('counter', next)
  return next
}

export function readInteractiveState(): InteractiveState {
  const raw = Widgets.getData('example-interactive')
  let count = 0
  let enabled = false
  let note = 'Tap a button or toggle'
  if (isRecord(raw)) {
    if (typeof raw.count === 'number' && Number.isFinite(raw.count)) count = Math.trunc(raw.count)
    if (typeof raw.enabled === 'boolean') enabled = raw.enabled
    if (typeof raw.note === 'string') note = raw.note
  }
  return {
    count: count,
    enabled: enabled,
    note: note,
    mmkvCount: readMMKVCounter(),
  }
}

export function writeInteractiveState(state: { count: number; enabled: boolean; note: string }): InteractiveState {
  Widgets.setData('example-interactive', {
    count: Math.trunc(state.count),
    enabled: state.enabled,
    note: state.note,
  })
  return {
    count: Math.trunc(state.count),
    enabled: state.enabled,
    note: state.note,
    mmkvCount: readMMKVCounter(),
  }
}

export function readNetworkConfig(): NetworkConfig {
  const raw = Widgets.getData('example-network')
  if (isRecord(raw) && typeof raw.url === 'string' && raw.url.trim().length > 0) {
    return { url: raw.url.trim() }
  }
  return { url: defaultNetworkURL }
}

export function writeNetworkConfig(url: string): NetworkConfig {
  const trimmed = url.trim()
  const resolved = trimmed.length > 0 ? trimmed : defaultNetworkURL
  Widgets.setData('example-network', { url: resolved })
  return { url: resolved }
}

export function readPulseState(): PulseState {
  const raw = Widgets.getData('example-pulse')
  if (isRecord(raw) && typeof raw.taps === 'number' && Number.isFinite(raw.taps)) {
    return { taps: Math.trunc(raw.taps) }
  }
  return { taps: 0 }
}

export function writePulseState(taps: number): PulseState {
  const next = Math.max(0, Math.trunc(taps))
  Widgets.setData('example-pulse', { taps: next })
  return { taps: next }
}

export function readQuietModeState(): QuietModeState {
  const raw = Widgets.getData('example-quiet-mode')
  if (isRecord(raw) && typeof raw.quiet === 'boolean') {
    return { quiet: raw.quiet }
  }
  return { quiet: false }
}

export function writeQuietModeState(quiet: boolean): QuietModeState {
  Widgets.setData('example-quiet-mode', { quiet: quiet })
  return { quiet: quiet }
}
