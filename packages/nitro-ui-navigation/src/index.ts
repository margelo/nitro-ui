export { BaseNavigationContainer as NavigationContainer, useNavigation, useRoute } from '@react-navigation/core'
export { createBottomTabNavigator } from './createBottomTabNavigator'
export { createStackNavigator } from './createStackNavigator'
export { defaultBackTransition, zoomBackTransition } from './androidBackTransitions'
export {
  AndroidBackSwipeEdge,
  type AndroidBackTransition,
  type AndroidBackTransitionFrame,
  type AndroidBackTransitionInput,
  type AndroidBackTransitionStyle,
} from './specs/AndroidBackTransition'
export { SharedElement, type SharedElementProps } from './SharedElement'
export type { StackNavigationOptions } from './StackNavigationOptions'
export type { StackNavigationProp } from './StackNavigationProp'
export type { ScreenPresentation, TabBarImage } from './specs/NavigationScreen.nitro'
export type { TabBarIcon, TabBarSymbol, TabNavigationOptions } from './TabNavigationOptions'
export type { TabNavigationProp } from './TabNavigationProp'
