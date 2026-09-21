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

  type YogaPropKeys = keyof Required<YogaStyleProps>

  export const yogaPropSetters: {
    [K in YogaPropKeys]: (view: View, value: unknown) => void;
  } = {
    flex: function (view: View, value: unknown): void {
      const flex = value as number;
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetFlex(viewYogaNode, flex);
    },
    flexDirection: function (view: View, value: unknown): void {
      const flexDirectionRaw = value as YogaStyleValues["flexDirection"];
      const flexDirection = flexDirectionMap[flexDirectionRaw];
      if (flexDirection === undefined) {
        throw new Error(`Invalid flexDirection value: ${flexDirectionRaw}`);
      }
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetFlexDirection(viewYogaNode, flexDirection);
    },
    justifyContent: function (view: View, value: unknown): void {
      const justifyContentRaw = value as YogaStyleValues["justifyContent"];
      const justifyContent = justifyContentMap[justifyContentRaw];
      if (justifyContent === undefined) {
        throw new Error(`Invalid justifyContent value: ${justifyContentRaw}`);
      }
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetJustifyContent(viewYogaNode, justifyContent);
    },
    alignItems: function (view: View, value: unknown): void {
      const alignItemsRaw = value as YogaStyleValues["alignItems"];
      const alignItems = alignItemsMap[alignItemsRaw];
      if (alignItems === undefined) {
        throw new Error(`Invalid alignItems value: ${alignItemsRaw}`);
      }
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetAlignItems(viewYogaNode, alignItems);
    },
    alignSelf: function (view: View, value: unknown): void {
      const alignSelfRaw = value as YogaStyleValues["alignSelf"];
      const alignSelf = alignSelfMap[alignSelfRaw];
      if (alignSelf === undefined) {
        throw new Error(`Invalid alignSelf value: ${alignSelfRaw}`);
      }
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetAlignSelf(viewYogaNode, alignSelf);
    },
    width: function (view: View, value: unknown): void {
      const width = value as number;
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetWidth(viewYogaNode, width);
    },
    height: function (view: View, value: unknown): void {
      const height = value as number;
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetHeight(viewYogaNode, height);
    }
  }