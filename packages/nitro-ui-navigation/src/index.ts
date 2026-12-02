export {
  BaseNavigationContainer as NavigationContainer,
  CommonActions,
  createNavigationContainerRef,
  NavigationIndependentTree,
  StackActions,
  TabActions,
  useFocusEffect,
  useIsFocused,
  useNavigation,
  useNavigationContainerRef,
  useNavigationState,
  useRoute,
} from '@react-navigation/core'
export type { NavigationContainerRef, NavigationState, ParamListBase, RouteProp } from '@react-navigation/core'
export { createBottomTabNavigator } from './createBottomTabNavigator'
export { createStackNavigator } from './createStackNavigator'
export { SharedElement, type SharedElementProps } from './SharedElement'
export type { StackNavigationOptions } from './StackNavigationOptions'
export type { StackNavigationProp } from './StackNavigationProp'
export type { ScreenPresentation, TabBarImage } from './specs/NavigationScreen.nitro'
export type { TabBarIcon, TabBarSymbol, TabNavigationOptions } from './TabNavigationOptions'
export type { TabNavigationProp } from './TabNavigationProp'
