import type {
  YGAlign,
  YGFlexDirection,
  YGJustify,
} from "react-nitro-yoga";
import type { View } from "./specs/View.nitro";
import type { YogaStyleProps } from "./types/yogaProps";
import { getViewYogaNode } from "./components/View";

type YogaStyleValues = Required<YogaStyleProps>;

const flexDirectionMap: Record<
  YogaStyleValues["flexDirection"],
  YGFlexDirection
> = {
  column: yoga.YGFlexDirectionColumn,
  "column-reverse": yoga.YGFlexDirectionColumnReverse,
  row: yoga.YGFlexDirectionRow,
  "row-reverse": yoga.YGFlexDirectionRowReverse,
};

const alignItemsMap: Record<YogaStyleValues["alignItems"], YGAlign> = {
  "flex-start": yoga.YGAlignFlexStart,
  center: yoga.YGAlignCenter,
  "flex-end": yoga.YGAlignFlexEnd,
  stretch: yoga.YGAlignStretch,
  baseline: yoga.YGAlignBaseline,
};

// Only alignSelf supports inheriting the parent's alignItems through "auto".
const alignSelfMap: Record<YogaStyleValues["alignSelf"], YGAlign> = {
  auto: yoga.YGAlignAuto,
  ...alignItemsMap,
};

const justifyContentMap: Record<YogaStyleValues["justifyContent"], YGJustify> =
  {
    "flex-start": yoga.YGJustifyFlexStart,
    center: yoga.YGJustifyCenter,
    "flex-end": yoga.YGJustifyFlexEnd,
    "space-between": yoga.YGJustifySpaceBetween,
    "space-around": yoga.YGJustifySpaceAround,
    "space-evenly": yoga.YGJustifySpaceEvenly,
  };

export const yogaPropSetters: {
  [Key in keyof YogaStyleValues]: (
    view: View,
    value: YogaStyleValues[Key],
  ) => void;
} = {
  flex(view, flex) {
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetFlex(viewYogaNode, flex);
  },
  flexDirection(view, flexDirectionRaw) {
    const flexDirection = flexDirectionMap[flexDirectionRaw];
    if (flexDirection === undefined) {
      throw new Error(`Invalid flexDirection value: ${flexDirectionRaw}`);
    }
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetFlexDirection(viewYogaNode, flexDirection);
  },
  justifyContent(view, justifyContentRaw) {
    const justifyContent = justifyContentMap[justifyContentRaw];
    if (justifyContent === undefined) {
      throw new Error(`Invalid justifyContent value: ${justifyContentRaw}`);
    }
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetJustifyContent(viewYogaNode, justifyContent);
  },
  alignItems(view, alignItemsRaw) {
    const alignItems = alignItemsMap[alignItemsRaw];
    if (alignItems === undefined) {
      throw new Error(`Invalid alignItems value: ${alignItemsRaw}`);
    }
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetAlignItems(viewYogaNode, alignItems);
  },
  alignSelf(view, alignSelfRaw) {
    const alignSelf = alignSelfMap[alignSelfRaw];
    if (alignSelf === undefined) {
      throw new Error(`Invalid alignSelf value: ${alignSelfRaw}`);
    }
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetAlignSelf(viewYogaNode, alignSelf);
  },
  width(view, width) {
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetWidth(viewYogaNode, width);
  },
  height(view, height) {
    const viewYogaNode = getViewYogaNode(view);
    yoga.YGNodeStyleSetHeight(viewYogaNode, height);
  },
};

// Keep each key paired with its value type while iterating optional layout props.
export function applyYogaProps<Key extends keyof YogaStyleValues>(
  view: View,
  props: Partial<Pick<YogaStyleValues, Key>> | undefined,
): void {
  for (const key in props) {
    const value = props[key];
    if (value === undefined) {
      continue;
    }
    const setter = yogaPropSetters[key];
    setter(view, value);
  }
}
