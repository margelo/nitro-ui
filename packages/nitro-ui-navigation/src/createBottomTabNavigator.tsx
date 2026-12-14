import {
  createNavigatorFactory,
  useNavigationBuilder,
  type DefaultNavigatorOptions,
  type ParamListBase,
  type TypedNavigator,
} from '@react-navigation/core'
import { TabActions, TabRouter, type TabActionHelpers, type TabNavigationState, type TabRouterOptions } from '@react-navigation/routers'
import { useLayoutEffect, useState, type ReactNode } from 'react'
import { useRootContext } from 'nitro-ui-renderer'
import { NativeTabsHost } from './NativeTabsHost'
import { StackScreen } from './StackScreen'
import type { TabBarImage } from './specs/NavigationScreen.nitro'
import { NavigationTabs, type TabBarMinimizeBehavior } from './specs/NavigationTabs.nitro'
import { TabsAccessory, type BottomAccessoryProps } from './TabsAccessory'
import type { TabNavigationOptions } from './TabNavigationOptions'
import type { TabNavigationProp } from './TabNavigationProp'

type NavigatorProps = DefaultNavigatorOptions<
  ParamListBase, undefined, TabNavigationState<ParamListBase>,
  TabNavigationOptions, {}, TabNavigationProp<ParamListBase>
> & TabRouterOptions & {
  /**
   * Renders a view the tab bar shows with it, such as the controls of a media player. On iOS 26 and later it is
   * UIKit's bottom accessory, which fills the size UIKit gives it and moves beside the tab bar when the bar minimizes.
   * On Android it is directly above the tab bar and as tall as its content. Earlier iOS versions show none.
   * The navigator calls it as a function from its own accessory component, so return an element instead of calling hooks in it.
   */
  bottomAccessory?: (props: BottomAccessoryProps) => ReactNode
  /**
   * When the tab bar minimizes on iOS 26 and later. With `onScrollDown` the bar shrinks to the selected tab while
   * its content scrolls down. With `onScrollDown` and `onScrollUp` the tabs make the scroll view the user touches
   * the bottom content scroll view of its screen. Ignored elsewhere. Defaults to `automatic`.
   */
  tabBarMinimizeBehavior?: TabBarMinimizeBehavior
}

function BottomTabNavigator({ bottomAccessory, tabBarMinimizeBehavior = 'automatic', ...props }: NavigatorProps) {
  const { state, navigation, descriptors, render } = useNavigationBuilder<
    TabNavigationState<ParamListBase>, TabRouterOptions,
    TabActionHelpers<ParamListBase>, TabNavigationOptions, {}
  >(TabRouter, props)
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
    const selectedIcon = descriptor.options.tabBarSelectedIcon
    let tabBarSelectedImage: TabBarImage | undefined
    let tabBarSelectedSFSymbol: string | undefined
    if (selectedIcon !== undefined && 'sfSymbol' in selectedIcon) tabBarSelectedSFSymbol = selectedIcon.sfSymbol
    else tabBarSelectedImage = selectedIcon
    const badge = descriptor.options.tabBarBadge?.toString()
    return (
      <StackScreen key={route.key} title={title} headerShown={true} headerTintColor={undefined} presentation="card" sharedElementId={undefined} sheetAllowedDetents={undefined} sheetInitialDetentIndex={undefined} sheetGrabberVisible={undefined} sheetCornerRadius={undefined} tabBarImage={tabBarImage} tabBarSFSymbol={tabBarSFSymbol} tabBarSelectedImage={tabBarSelectedImage} tabBarSelectedSFSymbol={tabBarSelectedSFSymbol} tabBarBadge={badge} tabBarButtonTestID={descriptor.options.tabBarButtonTestID}>
        {element}
      </StackScreen>
    )
  })
  let accessory: ReactNode
  if (bottomAccessory === undefined || !tabs.supportsBottomAccessory) accessory = null
  else accessory = <TabsAccessory render={bottomAccessory} />
  const content = (
    <NativeTabsHost tabs={tabs} selectedIndex={state.index} tabBarMinimizeBehavior={tabBarMinimizeBehavior} layout={{ flex: 1 }}>
      {screens}
      {accessory}
    </NativeTabsHost>
  )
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
