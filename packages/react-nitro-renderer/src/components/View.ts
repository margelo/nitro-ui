import { View as NativeView } from "../hybrids";
import { registerView } from "../ViewRegistry";
import { viewPropsSetters } from "../ViewPropSetters";
import type { PropsWithChildren } from "react";
import type { YogaStyleProps } from "../types/YogaStyleProps";
import type { View as ViewSpec } from "../specs/View.nitro";

export type StyleProps = Pick<ViewSpec, "backgroundColor" | "borderColor"> &
  Partial<
    Pick<
      ViewSpec,
      | "borderRadiusTopLeft"
      | "borderRadiusTopRight"
      | "borderRadiusBottomLeft"
      | "borderRadiusBottomRight"
    >
  > & {
    borderRadius?: number;
  };

export type ViewProps = PropsWithChildren<{
  layout?: YogaStyleProps;
  style?: StyleProps;
}>;

export const View = registerView(
  "View",
  () => new NativeView(),
  viewPropsSetters,
);
