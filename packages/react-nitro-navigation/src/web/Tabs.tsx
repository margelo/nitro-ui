import {
  createNavigatorFactory,
  useNavigationBuilder,
  type DefaultNavigatorOptions,
  type ParamListBase,
  type TypedNavigator,
} from '@react-navigation/core'
import { TabActions, TabRouter, type TabActionHelpers, type TabNavigationState, type TabRouterOptions } from '@react-navigation/routers'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSafeAreaInsets } from 'react-nitro-renderer'
import type { TabBarImage } from '../specs/NavigationScreen.nitro'
import type { TabNavigationOptions } from '../TabNavigationOptions'
import type { TabNavigationProp } from '../TabNavigationProp'
import { Screen, SharedElementRegistry } from './screens'
import { navigatorDepth, registerTitleSource, scheduleTitleUpdate } from './title'

type NavigatorProps = DefaultNavigatorOptions<
  ParamListBase, undefined, TabNavigationState<ParamListBase>,
  TabNavigationOptions, {}, TabNavigationProp<ParamListBase>
> & TabRouterOptions

const activeTint = 'light-dark(#007aff, #0a84ff)'
const inactiveTint = '#8e8e93'

const iconURLs = new WeakMap<TabBarImage, Promise<string>>()

function iconURL(icon: TabBarImage): Promise<string> {
  let url = iconURLs.get(icon)
  if (url === undefined) {
    const image = 'loadImage' in icon ? icon.loadImage() : Promise.resolve(icon)
    url = image.then((loaded) => loaded.toBase64Async('png')).then((base64) => `url("data:image/png;base64,${base64}")`)
    iconURLs.set(icon, url)
  }
  return url
}

/** Draws a tab bar image as a template tinted with the tab's color, like a native tab bar. */
function TabIcon({ icon, tint }: { icon: TabBarImage; tint: string }) {
  const [mask, setMask] = useState<string | undefined>(undefined)
  useEffect(() => {
    let current = true
    iconURL(icon).then((url) => {
      if (current) setMask(url)
    }, (error: unknown) => console.error(error))
    return () => {
      current = false
    }
  }, [icon])
  if (mask === undefined) return null
  return (
    <div
      aria-hidden="true"
      style={{ width: 25, height: 25, background: tint, maskImage: mask, WebkitMaskImage: mask, maskSize: 'contain', WebkitMaskSize: 'contain', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat', maskPosition: 'center', WebkitMaskPosition: 'center' }}
    />
  )
}

function TabBar({ items, onSelect }: {
  items: { key: string; title: string; options: TabNavigationOptions; selected: boolean }[]
  onSelect: (key: string, name: string) => void
}) {
  const insets = useSafeAreaInsets()
  return (
    <div
      className="rn rn-bar rn-bar-bottom"
      role="tablist"
      style={{ flexDirection: 'row', height: 49 + insets.bottom, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }}
    >
      {items.map((item) => {
        const icon = item.options.tabBarIcon
        const tint = item.selected ? activeTint : inactiveTint
        const badge = item.options.tabBarBadge
        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={item.selected}
            onClick={() => onSelect(item.key, item.title)}
            className="rn-bar-button"
            style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, cursor: 'pointer', color: tint, font: '500 10px system-ui, -apple-system, sans-serif', position: 'relative' }}
          >
            <div className="rn" style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}>
              {icon !== undefined && 'sfSymbol' in icon === false && <TabIcon icon={icon} tint={tint} />}
              {icon !== undefined && 'sfSymbol' in icon && (
                <div style={{ width: 22, height: 22, borderRadius: 6, border: `2px solid ${tint}`, boxSizing: 'border-box' }} />
              )}
              {badge !== undefined && (
                <div style={{ position: 'absolute', top: -2, left: '55%', minWidth: 18, height: 18, padding: '0 5px', boxSizing: 'border-box', borderRadius: 9, background: '#ff3b30', color: '#fff', font: '600 12px/18px system-ui, sans-serif', textAlign: 'center' }}>
                  {String(badge)}
                </div>
              )}
            </div>
            {item.title}
          </button>
        )
      })}
    </div>
  )
}

function BottomTabNavigator(props: NavigatorProps) {
  const { state, navigation, descriptors, render } = useNavigationBuilder<
    TabNavigationState<ParamListBase>, TabRouterOptions,
    TabActionHelpers<ParamListBase>, TabNavigationOptions, {}
  >(TabRouter, props)
  const [registry] = useState(() => new SharedElementRegistry())
  const focusedRoute = state.routes[state.index]
  if (focusedRoute === undefined) {
    throw new Error(`Missing route for tab ${state.index}`)
  }
  const [loaded, setLoaded] = useState([focusedRoute.key])
  if (!loaded.includes(focusedRoute.key)) {
    setLoaded([...loaded, focusedRoute.key])
  }

  const stateRef = useRef(state)
  const descriptorsRef = useRef(descriptors)
  useLayoutEffect(() => {
    stateRef.current = state
    descriptorsRef.current = descriptors
    scheduleTitleUpdate()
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
    path: () => {
      const current = stateRef.current
      const route = current.routes[current.index]
      return route === undefined ? undefined : `#/${encodeURIComponent(route.name)}`
    },
  }), [navigation])

  const items = state.routes.map((route, index) => {
    const descriptor = descriptors[route.key]
    if (descriptor === undefined) {
      throw new Error(`Missing descriptor for ${route.name}`)
    }
    return { key: route.key, name: route.name, title: descriptor.options.title ?? route.name, options: descriptor.options, selected: index === state.index }
  })
  const screens = state.routes.map((route, index) => {
    const descriptor = descriptors[route.key]
    if (descriptor === undefined) {
      throw new Error(`Missing descriptor for ${route.name}`)
    }
    const { lazy = true } = descriptor.options
    const element = lazy && !loaded.includes(route.key) ? null : descriptor.render()
    return (
      <Screen key={route.key} screenKey={route.key} registry={registry} active={index === state.index}>
        {element}
      </Screen>
    )
  })
  const onSelect = (key: string) => {
    const route = state.routes.find((candidate) => candidate.key === key)
    if (route === undefined) return
    navigation.dispatch({ ...TabActions.jumpTo(route.name), target: state.key })
  }
  return render(
    <div className="rn" style={{ flexGrow: 1, flexShrink: 0, flexBasis: 0 }}>
      <div className="rn" style={{ flexGrow: 1, flexShrink: 0, flexBasis: 0, overflow: 'clip' }}>
        {screens}
      </div>
      <TabBar items={items} onSelect={onSelect} />
    </div>,
  )
}

type TabTypeBag<ParamList extends ParamListBase> = {
  ParamList: ParamList
  NavigatorID: undefined
  State: TabNavigationState<ParamList>
  ScreenOptions: TabNavigationOptions
  EventMap: {}
  NavigationList: { [RouteName in keyof ParamList]: TabNavigationProp<ParamList, RouteName> }
  Navigator: typeof BottomTabNavigator
}

/** Creates a bottom tab navigator backed by React Navigation's router. */
export const createBottomTabNavigator: <ParamList extends ParamListBase>() => TypedNavigator<TabTypeBag<ParamList>> =
  createNavigatorFactory(BottomTabNavigator)
