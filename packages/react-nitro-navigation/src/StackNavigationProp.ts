import type { NavigationProp, ParamListBase } from '@react-navigation/core'
import type { StackActionHelpers, StackNavigationState } from '@react-navigation/routers'
import type { StackNavigationOptions } from './StackNavigationOptions'

/** Navigation commands exposed to screens in a Nitro stack. */
export type StackNavigationProp<ParamList extends ParamListBase, RouteName extends keyof ParamList = keyof ParamList> = NavigationProp<
  ParamList, RouteName, undefined, StackNavigationState<ParamList>, StackNavigationOptions, {}
> & StackActionHelpers<ParamList>
