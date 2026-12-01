/// <reference path="./assets.d.ts" />

export { registerApp, renderRoot } from './web/renderRoot'
export type * from './types/ReactNitroReconcilerHostConfig'
export type { LayoutLength } from './types/LayoutStyleProps'
export { Application, ViewController, Window, WindowScene } from './hybrids.web'
export { View } from './web/components/View'
export type {
  BoxShadow,
  LinearGradientBackground,
  RotationStyleProps,
  ScaleStyleProps,
  SharedStyleProps,
  SharedViewProps,
  StyleProps,
  TranslationStyleProps,
  ViewProps,
} from './types/ViewProps'
export type { View as ViewSpec } from './specs/View.nitro'
export type { ContainerView as ViewRef } from './specs/ContainerView.nitro'
export { processColor, type ColorValue } from './ColorValue'
export { MaskedView, NativeMaskedView } from './web/components/MaskedView'
export type { MaskedViewProps } from './types/ComponentProps'
export type { Point3D, CornerCurve } from './specs/View.nitro'
export type { Corner } from './specs/Corner'
export { Text } from './web/components/View'
export type { TextProps } from './types/ComponentProps'
export type { FontAsset } from './types/FontAsset'
export type { FontWeight, EllipsizeMode } from './specs/Label.nitro'
export { TextInput } from './web/components/TextInput'
export type { TextInputProps } from './components/TextInput/TextInputProps'
export type { TextInput as TextInputRef } from './specs/TextInput/TextInput.nitro'
export type { TextInputChange } from './specs/TextInput/TextInputChange'
export type { TextInputEdit } from './specs/TextInput/TextInputEdit'
export { ScrollView } from './web/components/ScrollView'
export type { ScrollViewProps, ScrollViewContentProps } from './types/ComponentProps'
export type { ContentInsetAdjustmentBehavior } from './specs/ScrollView.nitro'
export { ScrollViewContent } from './web/components/View'
export type { RefreshControl } from './components/RefreshControl'
export { List, type ListProps, type ListRenderers } from './web/list/List'
export {
  createListDataSource,
  ListDataSource,
  type ListDataSourceConfig,
  type ListItem,
} from './components/List/ListDataSource'
export { getViewLayoutNode } from './web/hooks'
export { useSafeAreaInsets } from './hooks/useSafeAreaInsets'
export { useKeyboardInset } from './hooks/useKeyboardInset'
export { useColorScheme } from './web/Appearance'
export { Appearance, type ColorSchemeName, type ColorSchemeOverride } from './web/Appearance'
export { useRootContext } from './hooks/useRootContext'
export { RootContext as ViewControllerContext } from './contexts/RootContext'
export { registerView } from './web/registerView'
export { viewPropsSetters } from './web/viewPropsSetters'
export type { ViewDefinitionMap } from './types/ViewPropsUpdater'
export type { ListenerSubscription } from './specs/ListenerSubscription'
export type { EdgeInsets } from './specs/EdgeInsets'
export type { TextRange } from './specs/TextRange'

export { GestureRecognizerState } from './specs/Gestures/GestureRecognizerState'
export { LongPressGestureRecognizer, PanGestureRecognizer, TapGestureRecognizer } from './web/gestures/publicRecognizers'
export type { Point } from './specs/Gestures/PanGestureRecognizer.nitro'

export { type Animator } from './specs/Animations/Animator.nitro'
export { AnimationCurve } from './specs/Animations/AnimationCurve'

export { Image } from './web/components/Image'
export type { DropShadow, ImageFilterStyle, ImageProps, ImageStyleProps } from './types/ComponentProps'
