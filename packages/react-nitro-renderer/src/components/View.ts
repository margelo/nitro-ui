import { Application } from "../hybrids";
import { registerView } from "../ViewRegistry";
import { viewPropsSetters, type ViewProps as ViewPropsFromViewPropSetters } from "../ViewPropSetters";
import type { PropsWithChildren } from "react";
import type { View as ViewSpec } from "../specs/View.nitro";
import type { LinearGradientOptions } from "../specs/ContainerView.nitro";
import { applyStyleProps, containerStylePropSetters } from "../StylePropSetters";
import type { ColorValue } from "../ColorValue";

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
export type LinearGradientBackground = Omit<LinearGradientOptions, "colors"> & {
  /** Identifies a linear gradient. */
  type: "linear-gradient";
  /** At least two colors. */
  colors: ColorValue[];
};

export type StyleProps<Background = ColorValue | LinearGradientBackground> =
  Partial<Pick<ViewSpec, "opacity" | "cornerRadius" | "maskedCorners" | "cornerCurve">> &
  TranslationStyleProps &
  ScaleStyleProps & {
    borderColor?: ColorValue;
    /** A background fill. Omit to clear the fill. */
    background?: Background;
  };

export type ViewProps<Background = ColorValue | LinearGradientBackground> =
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
