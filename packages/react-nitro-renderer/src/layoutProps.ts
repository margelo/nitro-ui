import type {
  YGAlign,
  YGFlexDirection,
  YGJustify,
} from "react-nitro-yoga";
import type { YogaStyleProps } from "./ViewRegistry";
import { yogaStylePropKeys } from "./ViewRegistry";
import type { View } from "./specs/View.nitro";
import { getViewYogaNode } from "./components/View";

type YogaStyleValues = Required<YogaStyleProps>;

// These constants are generated from the pinned Yoga headers.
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

function keyIsYogaProp(key: string): key is keyof YogaStyleProps {
  return yogaStylePropKeys.has(key as keyof YogaStyleProps);
}

export function updateYogaProp(
  key: string,
  value: unknown,
  view: View,
): boolean {
  if (!keyIsYogaProp(key)) {
    return false;
  }
  const yoga = globalThis.yoga;
  const viewYogaNode = getViewYogaNode(view);
  if (key === "flex") {
    // TODO: this is shit with the as cast, this must be properly typed from the start
    const flex = value as number;
    yoga.YGNodeStyleSetFlex(viewYogaNode, flex);
  } else if (key === "flexDirection") {
    const flexDirectionRaw = value as YogaStyleValues["flexDirection"];
    const flexDirection = flexDirectionMap[flexDirectionRaw];
    if (flexDirection === undefined) {
      throw new Error(`Invalid flexDirection value: ${flexDirectionRaw}`);
    }
    yoga.YGNodeStyleSetFlexDirection(viewYogaNode, flexDirection);
  } else if (key === "justifyContent") {
    const justifyContentRaw = value as YogaStyleValues["justifyContent"];
    const justifyContent = justifyContentMap[justifyContentRaw];
    if (justifyContent === undefined) {
      throw new Error(`Invalid justifyContent value: ${justifyContentRaw}`);
    }
    yoga.YGNodeStyleSetJustifyContent(viewYogaNode, justifyContent);
  } else if (key === "alignItems") {
    const alignItemsRaw = value as YogaStyleValues["alignItems"];
    const alignItems = alignItemsMap[alignItemsRaw];
    if (alignItems === undefined) {
      throw new Error(`Invalid alignItems value: ${alignItemsRaw}`);
    }
    yoga.YGNodeStyleSetAlignItems(viewYogaNode, alignItems);
  } else if (key === "alignSelf") {
    const alignSelfRaw = value as YogaStyleValues["alignSelf"];
    const alignSelf = alignSelfMap[alignSelfRaw];
    if (alignSelf === undefined) {
      throw new Error(`Invalid alignSelf value: ${alignSelfRaw}`);
    }
    yoga.YGNodeStyleSetAlignSelf(viewYogaNode, alignSelf);
  } else if (key === "width") {
    const width = value as number;
    yoga.YGNodeStyleSetWidth(viewYogaNode, width);
  } else if (key === "height") {
    const height = value as number;
    yoga.YGNodeStyleSetHeight(viewYogaNode, height);
  }

  return true;
}
