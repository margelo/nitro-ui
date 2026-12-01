import type { PropsWithChildren } from "react";
import type { ColorValue } from "../ColorValue";
import type { BoxShadowOptions, LinearGradientOptions } from "../specs/ContainerView.nitro";
import type { GestureRecognizer } from "../specs/Gestures/GestureRecognizer.nitro";
import type { View as ViewSpec } from "../specs/View.nitro";
import type { LayoutStyleProps } from "./LayoutStyleProps";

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

export type RotationStyleProps = {
  /** Clockwise rotation around the view's center, in degrees. Layout keeps the unrotated frame. */
  rotate?: number;
};

/** A linear gradient used as a {@linkcode View} background. */
export type LinearGradientBackground = Omit<LinearGradientOptions, "colors"> & {
  /** Identifies a linear gradient. */
  type: "linear-gradient";
  /** At least two colors. */
  colors: ColorValue[];
};

export type SharedStyleProps<Background = ColorValue> =
  Partial<Pick<ViewSpec, "opacity" | "cornerRadius" | "maskedCorners" | "cornerCurve">> &
  TranslationStyleProps &
  ScaleStyleProps &
  RotationStyleProps & {
    borderColor?: ColorValue;
    /** A background fill. Omit to clear the fill. */
    background?: Background;
  };

export type BaseViewProps<Background = ColorValue> = {
  layout?: LayoutStyleProps;
  style?: SharedStyleProps<Background>;

  // Gestures:
  gestureRecognizers?: (view: ViewSpec) => GestureRecognizer[];
  isUserInteractionEnabled?: boolean
}

export type SharedViewProps = PropsWithChildren<BaseViewProps>;

/** A shadow cast by the rounded border box, in logical units. */
export type BoxShadow = Pick<BoxShadowOptions, "offsetX" | "offsetY"> &
  Partial<Pick<BoxShadowOptions, "blurRadius" | "spreadDistance" | "inset">> & {
    color: ColorValue;
  };

export type StyleProps<Background = ColorValue | LinearGradientBackground> = SharedStyleProps<Background> & {
  /** Shadows ordered front to back. Requires Android API 31 or later. */
  boxShadow?: readonly BoxShadow[];
};

export type ViewProps<Background = ColorValue | LinearGradientBackground> =
  Omit<SharedViewProps, "style"> & { style?: StyleProps<Background> };
