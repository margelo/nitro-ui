import type { YGNodeRef } from "react-nitro-yoga";
import type { View } from "./specs/View.nitro";

export function getViewYogaNode(view: View) {
  // TODO: We can't use the JSIConverter yet with swift,
  // so the yoga node is passed to us as a pointer address as number.
  // But actually tht YGNodeRef type we use with shermes yoga is also just a pointer.
  return view.yogaNodePtr as unknown as YGNodeRef;
}
