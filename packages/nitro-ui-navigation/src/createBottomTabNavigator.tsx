import {
  createNavigatorFactory,
  useNavigationBuilder,
  type DefaultNavigatorOptions,
  type ParamListBase,
  type TypedNavigator,
} from '@react-navigation/core'
import { TabActions, TabRouter, type TabActionHelpers, type TabNavigationState, type TabRouterOptions } from '@react-navigation/routers'
import { useLayoutEffect, useMemo, useState } from 'react'
import { useRootContext } from 'nitro-ui-renderer'
import { NativeTabsHost } from './NativeTabsHost'
import { StackScreen } from './StackScreen'
import type { TabBarImage } from './specs/NavigationScreen.nitro'
import { NavigationTabs } from './specs/NavigationTabs.nitro'
import type { TabBarOptions, TabNavigationOptions } from './TabNavigationOptions'
import type { TabNavigationProp } from './TabNavigationProp'

type NavigatorProps = DefaultNavigatorOptions<
  ParamListBase, undefined, TabNavigationState<ParamListBase>,
  TabNavigationOptions, {}, TabNavigationProp<ParamListBase>
> & TabRouterOptions & TabBarOptions

function BottomTabNavigator(props: NavigatorProps) {
  const { tabBarActiveTintColor, tabBarInactiveTintColor, tabBarBackgroundColor, tabBarActiveIndicatorColor, ...navigatorProps } = props
  const colors = useMemo(() => ({
    tabBarActiveTintColor: tabBarActiveTintColor,
    tabBarInactiveTintColor: tabBarInactiveTintColor,
    tabBarBackgroundColor: tabBarBackgroundColor,
    tabBarActiveIndicatorColor: tabBarActiveIndicatorColor,
  }), [tabBarActiveTintColor, tabBarInactiveTintColor, tabBarBackgroundColor, tabBarActiveIndicatorColor])
  const { state, navigation, descriptors, render } = useNavigationBuilder<
    TabNavigationState<ParamListBase>, TabRouterOptions,
    TabActionHelpers<ParamListBase>, TabNavigationOptions, {}
  >(TabRouter, navigatorProps)
  const parent = useRootContext()
  const [tabs] = useState(() => new NavigationTabs())

  useLayoutEffect(() => {
    tabs.attachTo(parent)
    const subscription = tabs.addOnTabSelectedListener((index) => {
      navigation.dispatch((current) => {
        const route = current.routes[index]
        if (route === undefined) {
          throw new Error(`Missing route for tab ${index}`)
        }
        return { ...TabActions.jumpTo(route.name), target: current.key }
      })
    })
    return () => {
      subscription.remove()
      tabs.removeFromParent()
    }
  }, [tabs, parent, navigation])

  const focusedRoute = state.routes[state.index]
  if (focusedRoute === undefined) {
    throw new Error(`Missing route for tab ${state.index}`)
  }
  const [loaded, setLoaded] = useState([focusedRoute.key])
  if (!loaded.includes(focusedRoute.key)) {
    setLoaded([...loaded, focusedRoute.key])
  }

  const screens = state.routes.map((route) => {
    const descriptor = descriptors[route.key]
    if (descriptor === undefined) {
      throw new Error(`Missing descriptor for ${route.name}`)
    }
    const title = descriptor.options.title ?? route.name
    const { lazy = true } = descriptor.options
    const element = lazy && !loaded.includes(route.key) ? null : descriptor.render()
    const icon = descriptor.options.tabBarIcon
    let tabBarImage: TabBarImage | undefined
    let tabBarSFSymbol: string | undefined
    if (icon !== undefined && 'sfSymbol' in icon) tabBarSFSymbol = icon.sfSymbol
    else tabBarImage = icon
    const badge = descriptor.options.tabBarBadge?.toString()
    return (
      <StackScreen key={route.key} title={title} headerShown={true} headerTintColor={undefined} presentation="card" sharedElementId={undefined} sheetAllowedDetents={undefined} sheetInitialDetentIndex={undefined} sheetGrabberVisible={undefined} sheetCornerRadius={undefined} tabBarImage={tabBarImage} tabBarSFSymbol={tabBarSFSymbol} tabBarBadge={badge}>
        {element}
      </StackScreen>
    )
  })
  const content = <NativeTabsHost tabs={tabs} selectedIndex={state.index} colors={colors} layout={{ flex: 1 }}>{screens}</NativeTabsHost>
  return render(content)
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

/** Creates a native bottom tab navigator backed by React Navigation's router. */
export const createBottomTabNavigator: <ParamList extends ParamListBase>() => TypedNavigator<TabTypeBag<ParamList>> =
  createNavigatorFactory(BottomTabNavigator)
