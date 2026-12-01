import type { ColorValue } from '../ColorValue'
import type { View } from '../specs/View.nitro'
import type { ImageFilterStyle } from '../types/ComponentProps'
import type { BaseViewProps, StyleProps } from '../types/ViewProps'
import type { LayoutStyleProps } from '../types/LayoutStyleProps'
import { applyCss } from './applyCss'
import { viewCss } from './css'
import { WebView } from './hybrids/WebView'

type ViewProps = BaseViewProps<ColorValue>

/** Applies the shared view props to a web view. Use it with `registerView` for custom host views. */
export const viewPropsSetters: {
  [propName in keyof ViewProps]: (
    view: View,
    value: ViewProps[propName],
    previousValue?: ViewProps[propName],
  ) => void
} = {
  layout: (view: View, layout?: LayoutStyleProps, previousLayout?: LayoutStyleProps) => {
    if (layout === previousLayout) return
    const previous = previousLayout === undefined ? undefined : viewCss(previousLayout, undefined)
    applyCss(WebView.from(view).element, viewCss(layout, undefined), previous)
  },
  style: (view: View, style?: StyleProps & ImageFilterStyle, previousStyle?: StyleProps & ImageFilterStyle) => {
    if (style === previousStyle) return
    const previous = previousStyle === undefined ? undefined : viewCss(undefined, previousStyle)
    applyCss(WebView.from(view).element, viewCss(undefined, style), previous)
  },
  gestureRecognizers: (view, value) => {
    view.setGestureRecognizers(value?.(view))
  },
  isUserInteractionEnabled: (view: View, value?: boolean) => {
    view.isUserInteractionEnabled = value ?? true
  },
}
