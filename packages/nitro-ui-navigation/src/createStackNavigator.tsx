import {
  createNavigatorFactory,
  useNavigationBuilder,
  type DefaultNavigatorOptions,
  type NavigationHelpers,
  type ParamListBase,
  type TypedNavigator,
} from '@react-navigation/core'
import { StackActions, StackRouter, type StackActionHelpers, type StackNavigationState, type StackRouterOptions } from '@react-navigation/routers'
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useRootContext } from 'nitro-ui-renderer'
import { defaultBackTransition } from './androidBackTransitions'
import { NativeStackHost } from './NativeStackHost'
import { StackScreen } from './StackScreen'
import { NavigationStack } from './specs/NavigationStack.nitro'
import type { StackNavigationOptions } from './StackNavigationOptions'
import type { StackNavigationProp } from './StackNavigationProp'

type NavigatorProps = DefaultNavigatorOptions<
  ParamListBase, undefined, StackNavigationState<ParamListBase>,
  StackNavigationOptions, {}, StackNavigationProp<ParamListBase>
> & StackRouterOptions

type Route = StackNavigationState<ParamListBase>['routes'][number]

function StackNavigator(props: NavigatorProps) {
  const { state, navigation, descriptors, render } = useNavigationBuilder<
    StackNavigationState<ParamListBase>, StackRouterOptions,
    StackActionHelpers<ParamListBase>, StackNavigationOptions, {}
  >(StackRouter, props)
  const routesPerScreen = useRef<number[]>([])
  // Closing a sheet also pops the cards pushed inside it.
  const routesToPop = useCallback((screenCount: number) => {
    return routesPerScreen.current.slice(-screenCount).reduce((sum, size) => sum + size, 0)
  }, [])

  const getDescriptor = (route: Route) => {
    const descriptor = descriptors[route.key]
    if (descriptor === undefined) {
      throw new Error(`Missing descriptor for ${route.name}`)
    }
    return descriptor
  }

  // A modal opens a sheet, and the cards pushed after it go into the sheet's own stack.
  const groups: { root: Route; sheet: boolean; routes: Route[] }[] = []
  for (const route of state.routes) {
    const last = groups.at(-1)
    // The first screen is always a card, so a sheet always has a screen to cover.
    const sheet = last !== undefined && getDescriptor(route).options.presentation === 'modal'
    if (last?.sheet === true && !sheet) {
      last.routes.push(route)
    } else {
      groups.push({ root: route, sheet, routes: [route] })
    }
  }
  useLayoutEffect(() => {
    routesPerScreen.current = groups.map((group) => group.routes.length)
  })

  const cardScreen = (route: Route) => {
    const descriptor = getDescriptor(route)
    const title = descriptor.options.title ?? route.name
    const headerShown = descriptor.options.headerShown ?? true
    const element = descriptor.render()
    const androidBackTransition = descriptor.options.androidBackTransition ?? defaultBackTransition
    return (
      <StackScreen
        key={route.key}
        title={title}
        headerShown={headerShown}
        headerTintColor={descriptor.options.headerTintColor}
        presentation="card"
        onAndroidBackPress={descriptor.options.onAndroidBackPress}
        androidBackTransition={androidBackTransition}
        sharedElementId={descriptor.options.sharedElementId}
        sheetAllowedDetents={undefined}
        sheetInitialDetentIndex={undefined}
        sheetGrabberVisible={undefined}
        sheetCornerRadius={undefined}
        tabBarImage={undefined}
        tabBarSFSymbol={undefined}
        tabBarBadge={undefined}
      >
        {element}
      </StackScreen>
    )
  }

  const sheetScreen = (root: Route, routes: Route[]) => {
    const { options } = getDescriptor(root)
    // Native code only takes numbers, so 'last' is sent as -1.
    const sheetInitialDetentIndex = options.sheetInitialDetentIndex === 'last' ? -1 : options.sheetInitialDetentIndex
    return (
      <StackScreen
        key={root.key}
        title={options.title ?? root.name}
        // The stack inside shows each screen's header.
        headerShown={false}
        headerTintColor={undefined}
        presentation="modal"
        sharedElementId={undefined}
        sheetAllowedDetents={options.sheetAllowedDetents}
        sheetInitialDetentIndex={sheetInitialDetentIndex}
        sheetGrabberVisible={options.sheetGrabberVisible}
        sheetCornerRadius={options.sheetCornerRadius}
        tabBarImage={undefined}
        tabBarSFSymbol={undefined}
        tabBarBadge={undefined}
      >
        <NativeStack navigation={navigation} stateKey={state.key} routesToPop={oneRoutePerScreen}>
          {routes.map(cardScreen)}
        </NativeStack>
      </StackScreen>
    )
  }

  const screens = groups.map((group) => group.sheet ? sheetScreen(group.root, group.routes) : cardScreen(group.root))
  return render(
    <NativeStack navigation={navigation} stateKey={state.key} routesToPop={routesToPop}>
      {screens}
    </NativeStack>,
  )
}

const oneRoutePerScreen = (screenCount: number) => screenCount

/** A native stack in the screen it renders in. When the user closes screens, it pops the routes they show. */
function NativeStack({ navigation, stateKey, routesToPop, children }: {
  navigation: NavigationHelpers<ParamListBase>
  stateKey: string
  routesToPop: (screenCount: number) => number
  children: ReactNode
}) {
  const parent = useRootContext()
  const [stack] = useState(() => new NavigationStack())

  useLayoutEffect(() => {
    stack.attachTo(parent)
    const subscription = stack.addOnPopListener((count) => {
      const action = StackActions.pop(routesToPop(count))
      navigation.dispatch({ ...action, target: stateKey })
    })
    return () => {
      subscription.remove()
      stack.removeFromParent()
    }
  }, [stack, parent, navigation, stateKey, routesToPop])

  return <NativeStackHost stack={stack} layout={{ flex: 1 }}>{children}</NativeStackHost>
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

/** Creates a native stack navigator backed by React Navigation's router. */
export const createStackNavigator: <ParamList extends ParamListBase>() => TypedNavigator<StackTypeBag<ParamList>> =
  createNavigatorFactory(StackNavigator)
