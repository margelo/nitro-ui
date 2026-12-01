import type { NavigationProp, ParamListBase } from '@react-navigation/core'
import type { TabActionHelpers, TabNavigationState } from '@react-navigation/routers'
import type { TabNavigationOptions } from './TabNavigationOptions'

/** Navigation commands exposed to screens in a Nitro bottom tab navigator. */
export type TabNavigationProp<ParamList extends ParamListBase, RouteName extends keyof ParamList = keyof ParamList> = NavigationProp<
  ParamList, RouteName, undefined, TabNavigationState<ParamList>, TabNavigationOptions, {}
> & TabActionHelpers<ParamList>
