import type { YGNodeRef } from "react-nitro-yoga";
import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import type { View as TView } from "../specs/View.nitro";
import { applyYogaProps } from "../layoutProps";
import type { PropsWithChildren } from "react";
import type { YogaStyleProps } from "../types/YogaStyleProps";

export type ViewProps = PropsWithChildren<{
  layout?: YogaStyleProps;
  style?: {
    backgroundColor?: number;
  };
}>;

const stylePropSetters: {
  [PropName in keyof Required<ViewProps>["style"]]-?: (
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

export const View = registerView(
  "View",
  () => uiManager.createView(),
  {
    layout: applyYogaProps,
    style(view, styleObject) {
      // TODO: this might come equal to unsetting all styles, which is something we properly have to support in the future
      if (styleObject == null) return;

      let propKey: keyof typeof styleObject;
      for (propKey in styleObject) {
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
