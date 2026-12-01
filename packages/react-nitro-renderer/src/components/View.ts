import { Application } from "../hybrids";
import { registerView } from "../ViewRegistry";
import { viewPropsSetters } from "../ViewPropSetters";
import type { View as ViewSpec } from "../specs/View.nitro";
import { applyStyleProps, containerStylePropSetters } from "../StylePropSetters";

export { type ViewSpec }
export type { ContainerView as ViewRef } from "../specs/ContainerView.nitro";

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
} from "../types/ViewProps";

export const View = registerView(
  "View",
  () => Application.createView(),
  {
    ...viewPropsSetters,
    style: (view, style, previousStyle) => {
      applyStyleProps(view, style, previousStyle, containerStylePropSetters);
    },
  },
);
