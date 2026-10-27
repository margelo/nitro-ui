import { Application } from "../hybrids";
import { registerView } from "../ViewRegistry";
import { viewPropsSetters, type ViewProps as ViewPropsFromViewPropSetters } from "../ViewPropSetters";
import type { PropsWithChildren } from "react";
import type { View as ViewSpec } from "../specs/View.nitro";

export { type ViewSpec }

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

export type StyleProps = Pick<ViewSpec, "backgroundColor" | "borderColor"> &
  Partial<Pick<ViewSpec, "opacity" | "cornerRadius" | "maskedCorners" | "cornerCurve">> &
  TranslationStyleProps &
  ScaleStyleProps;

export type ViewProps = PropsWithChildren<ViewPropsFromViewPropSetters>;

export const View = registerView(
  "View",
  () => Application.createView(),
  viewPropsSetters,
);
