import {
  createNavigatorFactory,
  useNavigationBuilder,
  type DefaultNavigatorOptions,
  type ParamListBase,
  type TypedNavigator,
} from '@react-navigation/core'
import { StackActions, StackRouter, type StackActionHelpers, type StackNavigationState, type StackRouterOptions } from '@react-navigation/routers'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { useSafeAreaInsets } from 'react-nitro-renderer'
import type { StackNavigationOptions } from '../StackNavigationOptions'
import type { StackNavigationProp } from '../StackNavigationProp'
import { popHistory, pushHistory, registerHistoryStack, setHistoryMoveListener } from './history'
import { Screen, SharedElementRegistry } from './screens'
import { navigatorDepth, registerTitleSource, scheduleTitleUpdate, settleHistory } from './title'

setHistoryMoveListener(settleHistory)

type NavigatorProps = DefaultNavigatorOptions<
  ParamListBase, undefined, StackNavigationState<ParamListBase>,
  StackNavigationOptions, {}, StackNavigationProp<ParamListBase>
> & StackRouterOptions

const duration = 350
const easing = 'cubic-bezier(0.2, 0.8, 0.2, 1)'

function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Runs a Web Animation where the environment supports it and the user has not asked for reduced motion. */
function animate(element: Element, keyframes: Keyframe[]): Animation | undefined {
  if (typeof element.animate !== 'function' || reducedMotion()) return undefined
  return element.animate(keyframes, { duration: duration, easing: easing })
}

function pathOf(element: Element, root: Element): number[] | undefined {
  const path: number[] = []
  let node: Element | null = element
  while (node !== null && node !== root) {
    const parent: Element | null = node.parentElement
    if (parent === null) return undefined
    path.unshift(Array.from(parent.children).indexOf(node))
    node = parent
  }
  return node === root ? path : undefined
}

function elementAt(root: Element, path: readonly number[]): Element | undefined {
  let node: Element | undefined = root
  for (const index of path) node = node?.children.item(index) ?? undefined
  return node
}

interface ExitingScreen {
  readonly key: string
  readonly clone: HTMLElement
  readonly scrolls: readonly { left: number; top: number }[]
  readonly shared: { id: string; rect: DOMRect } | undefined
}

/** Copies the screen that is about to unmount, so it can slide out after React removes it. */
function exitClone(key: string, element: HTMLElement, registry: SharedElementRegistry, sharedElementId: string | undefined): ExitingScreen | undefined {
  const clone = element.cloneNode(true)
  if (clone instanceof HTMLElement === false) return undefined
  clone.setAttribute('aria-hidden', 'true')
  clone.inert = true
  clone.style.pointerEvents = 'none'
  const scrolls = [...element.querySelectorAll('.rn-scroll, textarea')].map((scroller) => ({ left: scroller.scrollLeft, top: scroller.scrollTop }))
  let shared: ExitingScreen['shared']
  const source = sharedElementId === undefined ? undefined : registry.find(key, sharedElementId)
  if (sharedElementId !== undefined && source !== undefined) {
    shared = { id: sharedElementId, rect: source.getBoundingClientRect() }
    const path = pathOf(source, element)
    const copy = path === undefined ? undefined : elementAt(clone, path)
    if (copy instanceof HTMLElement) copy.style.visibility = 'hidden'
  }
  return { key: key, clone: clone, scrolls: scrolls, shared: shared }
}

function restoreScrolls(exiting: ExitingScreen): void {
  for (const [index, scroller] of [...exiting.clone.querySelectorAll('.rn-scroll, textarea')].entries()) {
    const offset = exiting.scrolls[index]
    if (offset === undefined) continue
    scroller.scrollLeft = offset.left
    scroller.scrollTop = offset.top
  }
}

/** Moves a shared element from where it was on the other screen to where it is now. */
function flyFrom(target: HTMLElement, start: DOMRect): void {
  const end = target.getBoundingClientRect()
  if (start.width === 0 || end.width === 0 || end.height === 0) return
  animate(target, [
    { transformOrigin: 'top left', transform: `translate(${start.left - end.left}px, ${start.top - end.top}px) scale(${start.width / end.width}, ${start.height / end.height})` },
    { transformOrigin: 'top left', transform: 'none' },
  ])
}

function Header({ title, backTitle, onBack }: { title: string; backTitle: string | undefined; onBack: () => void }) {
  const insets = useSafeAreaInsets()
  return (
    <div
      className="rn rn-bar rn-bar-top"
      role="banner"
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 44 + insets.top, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right, zIndex: 1 }}
    >
      {backTitle !== undefined && (
        <button
          type="button"
          onClick={onBack}
          aria-label={`Back to ${backTitle}`}
          className="rn-bar-button"
          style={{ position: 'absolute', left: 8 + insets.left, bottom: 0, height: 44, display: 'flex', alignItems: 'center', gap: 4, color: 'light-dark(#007aff, #0a84ff)', font: '17px system-ui, -apple-system, sans-serif', maxWidth: '30%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          <span aria-hidden="true" style={{ fontSize: 28, lineHeight: '28px', marginTop: -3 }}>‹</span>
          {backTitle}
        </button>
      )}
      <div role="heading" aria-level={1} style={{ font: '600 17px system-ui, -apple-system, sans-serif', maxWidth: '50%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {title}
      </div>
    </div>
  )
}

function StackNavigator(props: NavigatorProps) {
  const { state, navigation, descriptors, render } = useNavigationBuilder<
    StackNavigationState<ParamListBase>, StackRouterOptions,
    StackActionHelpers<ParamListBase>, StackNavigationOptions, {}
  >(StackRouter, props)
  const [registry] = useState(() => new SharedElementRegistry())
  const elements = useRef(new Map<string, HTMLElement>())
  const container = useRef<HTMLDivElement | null>(null)
  const previousKeys = useRef<string[]>(state.routes.map((route) => route.key))
  /** The number of screens a pop from browser history leaves, until the stack renders them. */
  const fromHistory = useRef<number | undefined>(undefined)
  const exiting = useRef<ExitingScreen | undefined>(undefined)

  const stateRef = useRef(state)
  const descriptorsRef = useRef(descriptors)
  const keys = state.routes.map((route) => route.key)
  const previousTop = previousKeys.current.at(-1)
  // React removes a popped screen before effects run, so copy it while it is still on screen. Its descriptor is
  // only in the previous render's descriptors.
  if (previousTop !== undefined && keys.includes(previousTop) === false && exiting.current?.key !== previousTop) {
    const element = elements.current.get(previousTop)
    const sharedElementId = descriptorsRef.current[previousTop]?.options.sharedElementId
    if (element !== undefined) exiting.current = exitClone(previousTop, element, registry, sharedElementId)
  }

  const onElement = useCallback((key: string, element: HTMLElement | null) => {
    if (element === null) elements.current.delete(key)
    else elements.current.set(key, element)
  }, [])

  useLayoutEffect(() => {
    stateRef.current = state
    descriptorsRef.current = descriptors
  })

  useLayoutEffect(() => registerTitleSource({
    depth: () => navigatorDepth(navigation),
    title: () => {
      if (navigation.isFocused() === false) return undefined
      const current = stateRef.current
      const route = current.routes[current.index]
      if (route === undefined) return undefined
      return descriptorsRef.current[route.key]?.options.title ?? route.name
    },
    path: () => `#/${stateRef.current.routes.map((route) => encodeURIComponent(route.name)).join('/')}`,
  }), [navigation])

  useLayoutEffect(() => registerHistoryStack({
    id: () => stateRef.current.key,
    pop: (count) => {
      const routes = stateRef.current.routes.length
      const popped = Math.min(count, routes - 1)
      if (popped <= 0) return
      fromHistory.current = routes - popped
      navigation.dispatch({ ...StackActions.pop(popped), target: stateRef.current.key })
    },
  }), [navigation])

  useLayoutEffect(() => {
    const before = previousKeys.current
    previousKeys.current = keys
    const top = keys.at(-1)
    const beforeTop = before.at(-1)
    scheduleTitleUpdate()
    // A pop that a beforeRemove listener prevented never renders, so match the change by its screen count.
    const historyChange = fromHistory.current === keys.length
    fromHistory.current = undefined
    if (top === beforeTop || top === undefined) return
    const change = keys.length - before.length
    if (historyChange === false && navigation.isFocused()) {
      const path = `#/${state.routes.map((route) => encodeURIComponent(route.name)).join('/')}`
      if (change > 0) pushHistory(state.key, change, path)
      else if (change < 0) popHistory(state.key, -change)
    }
    const host = container.current
    const incoming = elements.current.get(top)
    const leaving = exiting.current
    exiting.current = undefined
    if (host === null || incoming === undefined) return
    const outgoing = beforeTop === undefined ? undefined : elements.current.get(beforeTop)
    const active = document.activeElement
    // Focus left with a popped screen or its Back button lands on the body, so give it to the new screen.
    if (active === null || active === document.body || (outgoing !== undefined && outgoing.contains(active))) {
      incoming.focus({ preventScroll: true })
    }
    const pushed = before.includes(top) === false
    if (pushed) {
      animate(incoming, [{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }])
      if (outgoing !== undefined) {
        const animation = animate(outgoing, [{ transform: 'translateX(0)' }, { transform: 'translateX(-30%)' }])
        if (animation !== undefined) {
          outgoing.style.display = ''
          animation.finished.then(() => {
            if (outgoing.getAttribute('aria-hidden') === 'true') outgoing.style.display = 'none'
          }, () => {})
        }
      }
      const sharedElementId = descriptors[top]?.options.sharedElementId
      const source = sharedElementId === undefined || beforeTop === undefined ? undefined : registry.find(beforeTop, sharedElementId)
      const target = sharedElementId === undefined ? undefined : registry.find(top, sharedElementId)
      if (source !== undefined && target !== undefined) flyFrom(target, source.getBoundingClientRect())
      if (leaving !== undefined) {
        const animation = animate(leaving.clone, [{ transform: 'translateX(0)' }, { transform: 'translateX(-30%)' }])
        if (animation !== undefined) {
          host.prepend(leaving.clone)
          restoreScrolls(leaving)
          const remove = () => leaving.clone.remove()
          animation.finished.then(remove, remove)
        }
      }
      return
    }
    animate(incoming, [{ transform: 'translateX(-30%)' }, { transform: 'translateX(0)' }])
    if (leaving === undefined) return
    const animation = animate(leaving.clone, [{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }])
    if (animation === undefined) return
    host.append(leaving.clone)
    restoreScrolls(leaving)
    const remove = () => leaving.clone.remove()
    animation.finished.then(remove, remove)
    const shared = leaving.shared
    const target = shared === undefined ? undefined : registry.find(top, shared.id)
    if (shared !== undefined && target !== undefined) flyFrom(target, shared.rect)
  })

  const focusedRoute = state.routes[state.index]
  const focusedDescriptor = focusedRoute === undefined ? undefined : descriptors[focusedRoute.key]
  const headerShown = focusedDescriptor?.options.headerShown ?? true
  const backRoute = state.index > 0 ? state.routes[state.index - 1] : undefined
  const backTitle = backRoute === undefined ? undefined : descriptors[backRoute.key]?.options.title ?? backRoute.name
  const onBack = useCallback(() => {
    navigation.dispatch({ ...StackActions.pop(1), target: stateRef.current.key })
  }, [navigation])

  const screens = state.routes.map((route, index) => {
    const descriptor = descriptors[route.key]
    if (descriptor === undefined) {
      throw new Error(`Missing descriptor for ${route.name}`)
    }
    return (
      <Screen key={route.key} screenKey={route.key} registry={registry} active={index === state.index} onElement={onElement}>
        {descriptor.render()}
      </Screen>
    )
  })
  const title = focusedDescriptor?.options.title ?? focusedRoute?.name ?? ''
  return render(
    <div className="rn" style={{ flexGrow: 1, flexShrink: 0, flexBasis: 0 }}>
      {headerShown && <Header title={title} backTitle={backTitle} onBack={onBack} />}
      <div className="rn" ref={container} style={{ flexGrow: 1, flexShrink: 0, flexBasis: 0, overflow: 'clip' }}>
        {screens}
      </div>
    </div>,
  )
}

type StackTypeBag<ParamList extends ParamListBase> = {
  ParamList: ParamList
  NavigatorID: undefined
  State: StackNavigationState<ParamList>
  ScreenOptions: StackNavigationOptions
  EventMap: {}
  NavigationList: { [RouteName in keyof ParamList]: StackNavigationProp<ParamList, RouteName> }
  Navigator: typeof StackNavigator
}

/** Creates a stack navigator backed by React Navigation's router, with a header and browser history support. */
export const createStackNavigator: <ParamList extends ParamListBase>() => TypedNavigator<StackTypeBag<ParamList>> =
  createNavigatorFactory(StackNavigator)
