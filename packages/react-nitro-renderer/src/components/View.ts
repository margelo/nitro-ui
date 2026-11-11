import { Application } from "../hybrids";
import { registerView } from "../ViewRegistry";
import { viewPropsSetters, type ViewProps as ViewPropsFromViewPropSetters } from "../ViewPropSetters";
import type { PropsWithChildren } from "react";
import type { View as ViewSpec } from "../specs/View.nitro";
import type { LinearGradientOptions } from "../specs/ContainerView.nitro";
import { applyStyleProps, containerStylePropSetters } from "../StylePropSetters";

export { type ViewSpec }
export type { ContainerView as ViewRef } from "../specs/ContainerView.nitro";

export type TranslationStyleProps = {
  translateX?: number;
  translateY?: number;
  translateZ?: number;
};

export type ScaleStyleProps = {
  scale?: number;
  scaleX?: number;
  scaleY?: number;
  scaleZ?: number;
};

/** A linear gradient used as a {@linkcode View} background. */
export type LinearGradientBackground = LinearGradientOptions & {
  /** Identifies a linear gradient. */
  type: "linear-gradient";
};

export type StyleProps<Background = number | LinearGradientBackground> = Pick<ViewSpec, "borderColor"> &
  Partial<Pick<ViewSpec, "opacity" | "cornerRadius" | "maskedCorners" | "cornerCurve">> &
  TranslationStyleProps &
  ScaleStyleProps & {
    /** A background fill. Solid colors use 0xRRGGBBAA. Omit to clear the fill. */
    background?: Background;
  };

export type ViewProps<Background = number | LinearGradientBackground> =
  PropsWithChildren<ViewPropsFromViewPropSetters<Background>>;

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
