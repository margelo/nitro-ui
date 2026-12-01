import { z } from 'zod'
import { navigationStateSchema, rpcParams, type NavigationAction, type NavigationSnapshot, type NavigationState, type RPCResult } from '../protocol'
import { registerRPC, send } from './transport'

/** The global that React Nitro packages report to in Debug builds. */
export const devToolsHookName = '__REACT_NITRO_DEVTOOLS__'

/** The parts of React Navigation's container ref that DevTools uses. */
interface Container {
  getRootState(): unknown
  getCurrentRoute(): unknown
  canGoBack(): boolean
  addListener(type: string, listener: (event: unknown) => void): () => void
  navigate(name: string, params?: unknown): void
  goBack(): void
  dispatch(action: { type: string }): void
}

const containerMethods = ['getRootState', 'getCurrentRoute', 'canGoBack', 'addListener', 'navigate', 'goBack', 'dispatch'] as const

function isContainer(value: unknown): value is Container {
  if (typeof value !== 'object' || value === null) return false
  return containerMethods.every((name) => typeof Reflect.get(value, name) === 'function')
}

const actionEventSchema = z.object({
  data: z.object({
    action: z.object({ type: z.string(), payload: z.unknown().optional() }),
    noop: z.boolean().optional(),
  }),
})
const routeSchema = z.object({ name: z.string() })
const nestedRoutesSchema = z.object({ routes: z.array(z.object({ name: z.string(), state: z.unknown().optional() })) })

interface FocusedNavigator {
  state: NavigationState
  path: string[]
}

// Follows focused routes into nested navigators, so a stack inside a tab shows its own screens.
function focusedNavigator(value: unknown, path: string[]): FocusedNavigator | undefined {
  const state = navigationStateSchema.safeParse(value)
  if (!state.success) return undefined
  const nested = nestedRoutesSchema.safeParse(value)
  const route = nested.success ? nested.data.routes[state.data.index] : undefined
  const inner = route?.state === undefined ? undefined : focusedNavigator(route.state, [...path, route.name])
  return inner ?? { state: state.data, path: path }
}

const maxActions = 300
const actions: NavigationAction[] = []
let container: Container | undefined
let subscriptions: (() => void)[] = []
let sequence = 0
let pending: NavigationAction | undefined

// Navigation state and params are meant to be serializable; anything else becomes text.
function plain(value: unknown): unknown {
  if (value === undefined) return undefined
  try {
    const json: unknown = JSON.parse(JSON.stringify(value))
    return json
  } catch {
    return String(value)
  }
}

function currentName() {
  const route = routeSchema.safeParse(container?.getCurrentRoute())
  return route.success ? route.data.name : undefined
}

function snapshot(): NavigationSnapshot {
  if (container === undefined) return { attached: false, path: [], canGoBack: false }
  const focused = focusedNavigator(plain(container.getRootState()), [])
  return {
    attached: true,
    state: focused?.state,
    path: focused?.path ?? [],
    current: currentName(),
    canGoBack: container.canGoBack(),
  }
}

function record(action: NavigationAction) {
  actions.push(action)
  if (actions.length > maxActions) actions.splice(0, actions.length - maxActions)
  send({ type: 'navigation.action', data: action }, true)
}

/**
 * Lets DevTools show and drive a `NavigationContainer`. react-nitro-navigation calls this with the
 * container when it mounts and with `undefined` when it unmounts.
 */
function inspectNavigation(next: unknown) {
  if (next === container) return
  for (const unsubscribe of subscriptions) unsubscribe()
  subscriptions = []
  pending = undefined
  if (!isContainer(next)) {
    container = undefined
    send({ type: 'navigation.state', data: snapshot() }, true)
    return
  }
  container = next
  subscriptions = [
    // React Navigation reports each dispatched action before applying it.
    next.addListener('__unsafe_action__', (event) => {
      const parsed = actionEventSchema.safeParse(event)
      if (!parsed.success) return
      sequence += 1
      const action: NavigationAction = {
        id: sequence,
        ts: Date.now(),
        type: parsed.data.data.action.type,
        payload: plain(parsed.data.data.action.payload),
        from: currentName(),
        noop: parsed.data.data.noop === true,
      }
      if (action.noop) record(action)
      else pending = action
    }),
    next.addListener('state', () => {
      if (pending !== undefined) {
        record({ ...pending, to: currentName() })
        pending = undefined
      }
      send({ type: 'navigation.state', data: snapshot() }, true)
    }),
  ]
  send({ type: 'navigation.state', data: snapshot() }, true)
}

function requireContainer() {
  if (container === undefined) throw new Error('The app has no NavigationContainer from react-nitro-navigation')
  return container
}

export function installNavigation() {
  Reflect.set(globalThis, devToolsHookName, { inspectNavigation: inspectNavigation })

  registerRPC('navigation.snapshot', (): RPCResult<'navigation.snapshot'> => ({ ...snapshot(), actions: actions }))
  registerRPC('navigation.navigate', (input): RPCResult<'navigation.navigate'> => {
    const { name, params } = rpcParams['navigation.navigate'].parse(input)
    requireContainer().navigate(name, params)
    return true
  })
  registerRPC('navigation.goBack', (): RPCResult<'navigation.goBack'> => {
    const navigation = requireContainer()
    if (!navigation.canGoBack()) throw new Error('Already at the first screen')
    navigation.goBack()
    return true
  })
  registerRPC('navigation.popToTop', (): RPCResult<'navigation.popToTop'> => {
    requireContainer().dispatch({ type: 'POP_TO_TOP' })
    return true
  })
}
