import {
  createNavigatorFactory,
  useNavigationBuilder,
  usePreventRemoveContext,
  type DefaultNavigatorOptions,
  type ParamListBase,
  type TypedNavigator,
} from '@react-navigation/core'
import { StackActions, StackRouter, type StackActionHelpers, type StackNavigationState, type StackRouterOptions } from '@react-navigation/routers'
import { useLayoutEffect, useState } from 'react'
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

function useStackBuilder(props: NavigatorProps) {
  return useNavigationBuilder<
    StackNavigationState<ParamListBase>, StackRouterOptions,
    StackActionHelpers<ParamListBase>, StackNavigationOptions, {}
  >(StackRouter, props)
}

function StackNavigator(props: NavigatorProps) {
  const { state, navigation, descriptors, render } = useStackBuilder(props)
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
      <StackScreens state={state} descriptors={descriptors} />
    </NativeStackHost>
  )
  return render(content)
}

// Rendered inside the navigator's content, which provides the routes that prevent their removal.
function StackScreens({ state, descriptors }: Pick<ReturnType<typeof useStackBuilder>, 'state' | 'descriptors'>) {
  const { preventedRoutes } = usePreventRemoveContext()
  return state.routes.map((route) => {
    const descriptor = descriptors[route.key]
    if (descriptor === undefined) {
      throw new Error(`Missing descriptor for ${route.name}`)
    }
    const title = descriptor.options.title ?? route.name
    const headerShown = descriptor.options.headerShown ?? true
    const presentation = descriptor.options.presentation ?? 'card'
    const { sheetAllowedDetents, sheetGrabberVisible, sheetCornerRadius } = descriptor.options
    // Native code only takes numbers, so 'last' is sent as -1.
    const sheetInitialDetentIndex = descriptor.options.sheetInitialDetentIndex === 'last' ? -1 : descriptor.options.sheetInitialDetentIndex
    const element = descriptor.render()
    const androidBackTransition = descriptor.options.androidBackTransition ?? defaultBackTransition
    return (
      <StackScreen
        key={route.key}
        title={title}
        headerShown={headerShown}
        headerTintColor={descriptor.options.headerTintColor}
        presentation={presentation}
        preventNativeDismiss={preventedRoutes[route.key]?.preventRemove ?? false}
        onAndroidBackPress={descriptor.options.onAndroidBackPress}
        androidBackTransition={androidBackTransition}
        sharedElementId={descriptor.options.sharedElementId}
        sheetAllowedDetents={sheetAllowedDetents}
        sheetInitialDetentIndex={sheetInitialDetentIndex}
        sheetGrabberVisible={sheetGrabberVisible}
        sheetCornerRadius={sheetCornerRadius}
        tabBarImage={undefined}
        tabBarSFSymbol={undefined}
        tabBarBadge={undefined}
      >
        {element}
      </StackScreen>
    )
  })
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
