import type { PropsWithChildren } from "react";
import type { YGNodeRef } from "react-nitro-yoga";
import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import type { View as TView } from "../specs/View.nitro";
import type { YogaStyleProps } from "../types/yogaProps";
import { yogaPropSetters } from "../layoutProps";

export type ViewProps = PropsWithChildren<{
  layout?: YogaStyleProps;
  style?: {
    backgroundColor?: number;
  };
}>;

const stylePropSetters: {
  [PropName in keyof Required<ViewProps>["style"]]: (
    view: TView,
    value: Required<ViewProps>["style"][PropName],
  ) => void;
} = {
  backgroundColor(view, value) {
    if (value != null) {
      view.setBackgroundColor(value);
    }
  },
};

export const View = registerView<TView, ViewProps>(
  "View",
  () => uiManager.createView(),
  {
    layout(view, layoutObject) {
      // TODO(perf): we do have to for loop over all the props … can we maybe with a babel plugin flatten this out?
      for (const propKeyUntyped in layoutObject) {
        // TODO(PR): is there a way that propKey is not of type "string" ?
        const propKey = propKeyUntyped as keyof typeof layoutObject;
        const propValue = layoutObject[propKey];
        const setter = yogaPropSetters[propKey];
        setter(view, propValue); // TODO(PR): next, make in layoutProps the arg not unknown!
      }
    },
    style(view, styleObject) {
      for (const propKeyUntyped in styleObject) {
        const propKey = propKeyUntyped as keyof typeof styleObject;
        const propValue = styleObject[propKey];
        const setter = stylePropSetters[propKey]!; // TODO(PR): why is this optional?
        setter(view, propValue)
      }
    },
  },
);

export function getViewYogaNode(view: TView) {
  // TODO: We can't use the JSIConverter yet with swift,
  // so the yoga node is passed to us as a pointer address as number.
  // But actually tht YGNodeRef type we use with shermes yoga is also just a pointer.
  return view.yogaNodePtr as unknown as YGNodeRef;
}
