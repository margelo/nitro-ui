import {
  createNavigatorFactory,
  useNavigationBuilder,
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
import type { BottomSheetState } from './specs/NavigationScreen.nitro'
import { NavigationStack } from './specs/NavigationStack.nitro'
import type { StackNavigationOptions } from './StackNavigationOptions'
import type { StackNavigationEventMap, StackNavigationProp } from './StackNavigationProp'

type NavigatorProps = DefaultNavigatorOptions<
  ParamListBase, undefined, StackNavigationState<ParamListBase>,
  StackNavigationOptions, StackNavigationEventMap, StackNavigationProp<ParamListBase>
> & StackRouterOptions

function StackNavigator(props: NavigatorProps) {
  const { state, navigation, descriptors, render } = useNavigationBuilder<
    StackNavigationState<ParamListBase>, StackRouterOptions,
    StackActionHelpers<ParamListBase>, StackNavigationOptions, StackNavigationEventMap
  >(StackRouter, props)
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

  const screens = state.routes.map((route) => {
    const descriptor = descriptors[route.key]
    if (descriptor === undefined) {
      throw new Error(`Missing descriptor for ${route.name}`)
    }
    const title = descriptor.options.title ?? route.name
    const headerShown = descriptor.options.headerShown ?? true
    const presentation = descriptor.options.presentation ?? 'card'
    const { modalPresentationStyle, sheetPresentationController, bottomSheetBehavior, sheetGrabberVisible, sheetCornerRadius, sheetExpandsWhenScrolledToEdge } = descriptor.options
    const element = descriptor.render()
    const androidBackTransition = descriptor.options.androidBackTransition ?? defaultBackTransition
    const onSelectedDetentIdentifierChange = (selectedDetentIdentifier: string | undefined) => {
      navigation.emit({ type: 'selectedDetentIdentifierChange', target: route.key, data: { selectedDetentIdentifier } })
    }
    const onBottomSheetStateChange = (sheetState: BottomSheetState) => {
      navigation.emit({ type: 'bottomSheetStateChange', target: route.key, data: { state: sheetState } })
    }
    return (
      <StackScreen
        key={route.key}
        title={title}
        headerShown={headerShown}
        headerTintColor={descriptor.options.headerTintColor}
        presentation={presentation}
        onAndroidBackPress={descriptor.options.onAndroidBackPress}
        androidBackTransition={androidBackTransition}
        sharedElementId={descriptor.options.sharedElementId}
        modalPresentationStyle={modalPresentationStyle}
        sheetPresentationController={sheetPresentationController}
        bottomSheetBehavior={bottomSheetBehavior}
        sheetGrabberVisible={sheetGrabberVisible}
        sheetCornerRadius={sheetCornerRadius}
        sheetExpandsWhenScrolledToEdge={sheetExpandsWhenScrolledToEdge}
        onSelectedDetentIdentifierChange={onSelectedDetentIdentifierChange}
        onBottomSheetStateChange={onBottomSheetStateChange}
        tabBarImage={undefined}
        tabBarSFSymbol={undefined}
        tabBarBadge={undefined}
      >
        {element}
      </StackScreen>
    )
  })
  const content = <NativeStackHost stack={stack} layout={{ flex: 1 }}>{screens}</NativeStackHost>
  return render(content)
}

type StackTypeBag<ParamList extends ParamListBase> = {
  ParamList: ParamList
  NavigatorID: undefined
  State: StackNavigationState<ParamList>
  ScreenOptions: StackNavigationOptions
  EventMap: StackNavigationEventMap
  NavigationList: { [RouteName in keyof ParamList]: StackNavigationProp<ParamList, RouteName> }
  Navigator: typeof StackNavigator
}

/** Creates a native stack navigator backed by React Navigation's router. */
export const createStackNavigator: <ParamList extends ParamListBase>() => TypedNavigator<StackTypeBag<ParamList>> =
  createNavigatorFactory(StackNavigator)
