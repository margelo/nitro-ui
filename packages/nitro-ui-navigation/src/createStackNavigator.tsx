import {
  createNavigatorFactory,
  useNavigationBuilder,
  type DefaultNavigatorOptions,
  type ParamListBase,
  type TypedNavigator,
} from '@react-navigation/core'
import { StackActions, StackRouter, type StackActionHelpers, type StackNavigationState, type StackRouterOptions } from '@react-navigation/routers'
import { memo, useLayoutEffect, useMemo, useState } from 'react'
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

type Routes = StackNavigationState<ParamListBase>['routes']
type StackDescriptors = ReturnType<typeof useStackNavigationBuilder>['descriptors']
type StackDescriptor = StackDescriptors[string]

type ShownScreens = {
  routes: Routes
  descriptors: StackDescriptors
  /** Popped screens whose views are still animating out of the window. */
  closing: StackDescriptor[]
}

function useStackNavigationBuilder(props: NavigatorProps) {
  return useNavigationBuilder<
    StackNavigationState<ParamListBase>, StackRouterOptions,
    StackActionHelpers<ParamListBase>, StackNavigationOptions, {}
  >(StackRouter, props)
}

/**
 * The screens that are still closing once the routes change. A pop keeps the popped screens, so they can animate out
 * with their content. A closing screen stays until its view has left the window, unless its route comes back.
 */
function closingScreens(previous: ShownScreens, routes: Routes): StackDescriptor[] {
  if (previous.routes === routes) return previous.closing
  const isPop = routes.length < previous.routes.length && routes.every((route, index) => previous.routes[index]?.key === route.key)
  const popped = isPop ? previous.routes.slice(routes.length).flatMap((route) => previous.descriptors[route.key] ?? []) : []
  const open = new Set(routes.map((route) => route.key))
  const stillClosing = previous.closing.filter((descriptor) => !open.has(descriptor.route.key))
  return [...popped, ...stillClosing]
}

/**
 * Whether every route still has the descriptor that was shown. React Navigation reuses a route's descriptor until the
 * route or its options change, but builds a new record of them on every render.
 */
function sameDescriptors(shown: ShownScreens, routes: Routes, descriptors: StackDescriptors) {
  return routes.every((route) => shown.descriptors[route.key] === descriptors[route.key])
}

/** Renders the stack's routes, and keeps popped screens mounted until their views have left the window. */
function StackScreens({ routes, descriptors }: { routes: Routes; descriptors: StackDescriptors }) {
  const [shown, setShown] = useState<ShownScreens>({ routes: routes, descriptors: descriptors, closing: [] })
  // Kept across renders, so a closing screen leaving doesn't render the open screens again.
  const open = useMemo(() => routes.map((route) => {
    const descriptor = descriptors[route.key]
    if (descriptor === undefined) {
      throw new Error(`Missing descriptor for ${route.name}`)
    }
    return renderScreen(descriptor, undefined)
  }), [routes, descriptors])
  const closing = useMemo(() => shown.closing.map((descriptor) => {
    const key = descriptor.route.key
    const exited = () => setShown((current) => ({ ...current, closing: current.closing.filter((other) => other.route.key !== key) }))
    return renderScreen(descriptor, exited)
  }), [shown.closing])
  if (shown.routes !== routes || !sameDescriptors(shown, routes, descriptors)) {
    // The popped routes' descriptors are only in the previous render's props. React renders this component again
    // right away, before using what it returns.
    setShown({ routes: routes, descriptors: descriptors, closing: closingScreens(shown, routes) })
    return null
  }
  return [...open, ...closing]
}

/**
 * A screen's content. React Navigation keeps a route's descriptor until the route or its options change, so the
 * content doesn't render again when only the stack around it changes, such as when the screen starts closing.
 */
const ScreenContent = memo(function ScreenContent({ descriptor }: { descriptor: StackDescriptor }) {
  return descriptor.render()
})

/** Renders a route's screen. A closing screen gets `onExited`, called once its view has left the window. */
function renderScreen(descriptor: StackDescriptor, onExited: (() => void) | undefined) {
  const { route, options } = descriptor
  const title = options.title ?? route.name
  const headerShown = options.headerShown ?? true
  const presentation = options.presentation ?? 'card'
  const { sheetAllowedDetents, sheetGrabberVisible, sheetCornerRadius } = options
  // Native code only takes numbers, so 'last' is sent as -1.
  const sheetInitialDetentIndex = options.sheetInitialDetentIndex === 'last' ? -1 : options.sheetInitialDetentIndex
  const androidBackTransition = options.androidBackTransition ?? defaultBackTransition
  return (
    <StackScreen
      key={route.key}
      title={title}
      headerShown={headerShown}
      headerTintColor={options.headerTintColor}
      presentation={presentation}
      onAndroidBackPress={options.onAndroidBackPress}
      androidBackTransition={androidBackTransition}
      sharedElementId={options.sharedElementId}
      sheetAllowedDetents={sheetAllowedDetents}
      sheetInitialDetentIndex={sheetInitialDetentIndex}
      sheetGrabberVisible={sheetGrabberVisible}
      sheetCornerRadius={sheetCornerRadius}
      tabBarImage={undefined}
      tabBarSFSymbol={undefined}
      tabBarBadge={undefined}
      onExited={onExited}
    >
      <ScreenContent descriptor={descriptor} />
    </StackScreen>
  )
}

function StackNavigator(props: NavigatorProps) {
  const { state, navigation, descriptors, render } = useStackNavigationBuilder(props)
  const parent = useRootContext()
  const [stack] = useState(() => new NavigationStack())

  useLayoutEffect(() => {
    stack.attachTo(parent)
    const subscription = stack.addOnPopListener((count) => {
      const action = StackActions.pop(count)
      navigation.dispatch({ ...action, target: state.key })
    })
    return () => {
      subscription.remove()
      stack.removeFromParent()
    }
  }, [stack, parent, navigation, state.key])

  const content = (
    <NativeStackHost stack={stack} layout={{ flex: 1 }}>
      <StackScreens routes={state.routes} descriptors={descriptors} />
    </NativeStackHost>
  )
  return render(content)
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
