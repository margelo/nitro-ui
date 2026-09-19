import type { PropsWithChildren } from "react";
import type { YGNodeRef } from "react-nitro-yoga";
import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import type {View as TView} from "../specs/View.nitro"

export const View = registerView<PropsWithChildren<TView>>("View", () => uiManager.createView());

export function getViewYogaNode(view: TView) {
  // TODO: We can't use the JSIConverter yet with swift,
  // so the yoga node is passed to us as a pointer address as number.
  // But actually tht YGNodeRef type we use with shermes yoga is also just a pointer.
  return view.yogaNodePtr as unknown as YGNodeRef;
}
