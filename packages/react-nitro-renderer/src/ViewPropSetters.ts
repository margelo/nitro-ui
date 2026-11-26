import { applyLayoutProps } from "./LayoutPropSetters";
import { applyStyleProps, stylePropSetters } from "./StylePropSetters";
import type { SharedStyleProps } from "./components/View";
import type { GestureRecognizer } from "./specs/Gestures/GestureRecognizer.nitro";
import type { LayoutStyleProps } from "./types/LayoutStyleProps";
import type { View } from "./specs/View.nitro";
import type { ColorValue } from "./ColorValue";

export type ViewProps<Background = ColorValue> = {
  layout?: LayoutStyleProps;
  style?: SharedStyleProps<Background>;

  // Gestures:
  gestureRecognizers?: (view: View) => GestureRecognizer[];
  isUserInteractionEnabled?: boolean
}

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
