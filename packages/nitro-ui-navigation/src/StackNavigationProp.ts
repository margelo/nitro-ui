import type { NavigationProp, ParamListBase } from '@react-navigation/core'
import type { StackActionHelpers, StackNavigationState } from '@react-navigation/routers'
import type { BottomSheetState } from './specs/NavigationScreen.nitro'
import type { StackNavigationOptions } from './StackNavigationOptions'

/** Events a Nitro stack sends to its screens. Listen with `navigation.addListener` or the screen's `listeners` prop. */
export type StackNavigationEventMap = {
  /**
   * Sent after the user drags a `modal` sheet to another height. Not sent when code changes the height.
   *
   * @platform iOS
   */
  selectedDetentIdentifierChange: { data: { selectedDetentIdentifier: string | undefined } }
  /**
   * Sent when a `modal` bottom sheet comes to rest in a new state, after the user drags it or code sets its state.
   *
   * @platform Android
   */
  bottomSheetStateChange: { data: { state: BottomSheetState } }
}

/** Navigation commands exposed to screens in a Nitro stack. */
export type StackNavigationProp<ParamList extends ParamListBase, RouteName extends keyof ParamList = keyof ParamList> = NavigationProp<
  ParamList, RouteName, undefined, StackNavigationState<ParamList>, StackNavigationOptions, StackNavigationEventMap
> & StackActionHelpers<ParamList>
