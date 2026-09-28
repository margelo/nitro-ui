import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import { viewPropsSetters } from "../ViewPropSetters";
import type { PropsWithChildren } from "react";
import type { YogaStyleProps } from "../types/YogaStyleProps";

export type ViewProps = PropsWithChildren<{
  layout?: YogaStyleProps;
  style?: {
    backgroundColor?: number;
  };
}>;

export const View = registerView(
  "View",
  () => uiManager.createView(),
  viewPropsSetters,
);
