import type { NavigationProp, ParamListBase } from '@react-navigation/core'
import type { StackActionHelpers, StackNavigationState } from '@react-navigation/routers'
import type { SplitNavigationOptions } from './SplitNavigationOptions'
import type { SplitActionHelpers } from './SplitRouter'

/** Navigation commands exposed to screens in a Nitro split navigator. */
export type SplitNavigationProp<ParamList extends ParamListBase, RouteName extends keyof ParamList = keyof ParamList> = NavigationProp<
  ParamList, RouteName, undefined, StackNavigationState<ParamList>, SplitNavigationOptions, {}
> & StackActionHelpers<ParamList> & SplitActionHelpers<ParamList>
