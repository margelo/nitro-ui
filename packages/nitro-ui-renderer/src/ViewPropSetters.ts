import { applyLayoutProps } from "./LayoutPropSetters";
import { applyStyleProps, stylePropSetters } from "./StylePropSetters";
import type { SharedStyleProps } from "./components/View";
import type { GestureRecognizer } from "./specs/Gestures/GestureRecognizer.nitro";
import type { LayoutStyleProps } from "./types/LayoutStyleProps";
import type { View } from "./specs/View.nitro";
import type { ColorValue } from "./ColorValue";
import type { AccessibilityProps } from "./types/AccessibilityProps";
import { applyAccessibilityActionHandler, applyAccessibilityActions, toCheckedState } from "./AccessibilityPropSetters";

// Props other packages add to every component through declaration merging. Declare them optional.
export interface ViewPropsExtension {}

export type ViewProps<Background = ColorValue> = ViewPropsExtension & AccessibilityProps & {
  layout?: LayoutStyleProps;
  style?: SharedStyleProps<Background>;

  // Gestures:
  /** Recognizers attached to this view. Each callback receives the view as its second argument. */
  gestureRecognizers?: GestureRecognizer[];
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
    view.setGestureRecognizers(value)
  },
  isUserInteractionEnabled: (view: View, value?: boolean) => {
    view.isUserInteractionEnabled = value ?? true
  },
  accessible: (view, value) => {
    view.accessible = value ?? false
  },
  'aria-label': (view, value) => {
    view.ariaLabel = value
  },
  accessibilityHint: (view, value) => {
    view.accessibilityHint = value
  },
  role: (view, value) => {
    view.role = value === 'none' || value === 'presentation' ? undefined : value
  },
  'aria-disabled': (view, value) => {
    view.ariaDisabled = value ?? false
  },
  'aria-selected': (view, value) => {
    view.ariaSelected = value ?? false
  },
  'aria-checked': (view, value) => {
    view.ariaChecked = toCheckedState(value)
  },
  'aria-expanded': (view, value) => {
    view.ariaExpanded = value
  },
  'aria-busy': (view, value) => {
    view.ariaBusy = value ?? false
  },
  'aria-hidden': (view, value) => {
    view.ariaHidden = value ?? false
  },
  'aria-valuemin': (view, value) => {
    view.ariaValueMin = value
  },
  'aria-valuemax': (view, value) => {
    view.ariaValueMax = value
  },
  'aria-valuenow': (view, value) => {
    view.ariaValueNow = value
  },
  'aria-valuetext': (view, value) => {
    view.ariaValueText = value
  },
  accessibilityActions: applyAccessibilityActions,
  onAccessibilityAction: applyAccessibilityActionHandler,
  'aria-modal': (view, value) => {
    view.ariaModal = value ?? false
  },
};
