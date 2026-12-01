import { applyLayoutProps } from "./LayoutPropSetters";
import { applyStyleProps, stylePropSetters } from "./StylePropSetters";
import type { View } from "./specs/View.nitro";
import type { BaseViewProps as ViewProps } from "./types/ViewProps";

export type { ViewProps }

export const viewPropsSetters: {
  [propName in keyof ViewProps]: (
    view: View,
    value: ViewProps[propName],
    previousValue?: ViewProps[propName],
  ) => void
} = {
  layout: applyLayoutProps,
  style: (view, style, previousStyle) => {
    applyStyleProps(view, style, previousStyle, stylePropSetters);
  },
  gestureRecognizers: (view, value) => {
    const gestureRecognizers = value?.(view)
    view.setGestureRecognizers(gestureRecognizers)
  },
  isUserInteractionEnabled: (view: View, value?: boolean) => {
    view.isUserInteractionEnabled = value ?? true
  },
};
