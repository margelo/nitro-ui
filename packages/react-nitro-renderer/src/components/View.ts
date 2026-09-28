import type { YGNodeRef } from "react-nitro-yoga";
import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import type { View as TView } from "../specs/View.nitro";
import { applyYogaProps } from "../YogaPropSetters";
import { applyStyleProps } from "../StylePropSetters";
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
  {
    layout: applyYogaProps,
    style: applyStyleProps,
  },
);

export function getViewYogaNode(view: TView) {
  // TODO: We can't use the JSIConverter yet with swift,
  // so the yoga node is passed to us as a pointer address as number.
  // But actually tht YGNodeRef type we use with shermes yoga is also just a pointer.
  return view.yogaNodePtr as unknown as YGNodeRef;
}
