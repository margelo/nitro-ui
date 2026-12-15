import { applyLayoutProps } from "./LayoutPropSetters";
import { applyStyleProps, stylePropSetters } from "./StylePropSetters";
import type { SharedStyleProps } from "./components/View";
import type { GestureRecognizer } from "./specs/Gestures/GestureRecognizer.nitro";
import type { LayoutStyleProps } from "./types/LayoutStyleProps";
import type { View } from "./specs/View.nitro";
import type { ColorValue } from "./ColorValue";

// Props other packages add to every component through declaration merging. Declare them optional.
export interface ViewPropsExtension {}

export type ViewProps<Background = ColorValue> = ViewPropsExtension & {
  layout?: LayoutStyleProps;
  style?: SharedStyleProps<Background>;

  // Gestures:
  /** Recognizers attached to this view. Each callback receives the view as its second argument. */
  gestureRecognizers?: GestureRecognizer[];
  isUserInteractionEnabled?: boolean
  /**
   * Finds this view in UI tests and automation tools such as XCUITest, UI Automator, Maestro and Appium.
   * Android reports it as the accessibility node's resource ID, which Espresso's `withId` does not read.
   */
  testID?: string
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
    view.setGestureRecognizers(value)
  },
  isUserInteractionEnabled: (view: View, value?: boolean) => {
    view.isUserInteractionEnabled = value ?? true
  },
  testID: (view, value) => {
    view.testID = value
  },
};
