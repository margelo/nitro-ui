import type {
  YGAlign,
  YGFlexDirection,
  YGJustify,
  YGNodeRef,
  YGOverflow,
} from "react-nitro-yoga";
import type { View } from "./specs/View.nitro";
import type { StrictMap } from "./types/StrictMap";
import type { YogaStyleProps } from "./types/YogaStyleProps";
import { getViewYogaNode } from "./getViewYogaNode";

type YogaStyleValues = Required<YogaStyleProps>;

const flexDirectionMap = new Map<
  YogaStyleValues["flexDirection"],
  YGFlexDirection
>([
  ["column", yoga.YGFlexDirectionColumn],
  ["column-reverse", yoga.YGFlexDirectionColumnReverse],
  ["row", yoga.YGFlexDirectionRow],
  ["row-reverse", yoga.YGFlexDirectionRowReverse],
]);

const alignItemsMap = new Map<YogaStyleValues["alignItems"], YGAlign>([
  ["flex-start", yoga.YGAlignFlexStart],
  ["center", yoga.YGAlignCenter],
  ["flex-end", yoga.YGAlignFlexEnd],
  ["stretch", yoga.YGAlignStretch],
  ["baseline", yoga.YGAlignBaseline],
]);

// Only alignSelf supports inheriting the parent's alignItems through "auto".
const alignSelfMap = new Map<YogaStyleValues["alignSelf"], YGAlign>([
  ["auto", yoga.YGAlignAuto],
  ...alignItemsMap,
]);

const justifyContentMap = new Map<YogaStyleValues["justifyContent"], YGJustify>([
  ["flex-start", yoga.YGJustifyFlexStart],
  ["center", yoga.YGJustifyCenter],
  ["flex-end", yoga.YGJustifyFlexEnd],
  ["space-between", yoga.YGJustifySpaceBetween],
  ["space-around", yoga.YGJustifySpaceAround],
  ["space-evenly", yoga.YGJustifySpaceEvenly],
]);

const overflowMap = new Map<YogaStyleValues["overflow"], YGOverflow>([
  ["visible", yoga.YGOverflowVisible],
  ["hidden", yoga.YGOverflowHidden],
  ["scroll", yoga.YGOverflowScroll],
]);

type YogaPropSetter = (yogaNode: YGNodeRef, props: YogaStyleProps, view: View) => void;

// Map is used as its faster than using plain object {}!
const StrictMap: StrictMap<keyof YogaStyleProps, YogaPropSetter> = Map;

export const yogaPropSetters = new StrictMap([
  [
    "flex",
    (yogaNode, props) => {
      const flex = props.flex;
      if (flex === undefined) {
        return;
      }
      yoga.YGNodeStyleSetFlex(yogaNode, flex);
    },
  ],
  [
    "flexDirection",
    (yogaNode, props) => {
      const flexDirectionRaw = props.flexDirection;
      if (flexDirectionRaw === undefined) {
        return;
      }
      const flexDirection = flexDirectionMap.get(flexDirectionRaw)!;
      yoga.YGNodeStyleSetFlexDirection(yogaNode, flexDirection);
    },
  ],
  [
    "flexShrink",
    (yogaNode, props) => {
      const flexShrink = props.flexShrink;
      if (flexShrink === undefined) {
        return;
      }
      yoga.YGNodeStyleSetFlexShrink(yogaNode, flexShrink);
    },
  ],
  [
    "flexGrow",
    (yogaNode, props) => {
      const flexGrow = props.flexGrow;
      if (flexGrow === undefined) {
        return;
      }
      yoga.YGNodeStyleSetFlexGrow(yogaNode, flexGrow);
    },
  ],
  [
    "justifyContent",
    (yogaNode, props) => {
      const justifyContentRaw = props.justifyContent;
      if (justifyContentRaw === undefined) {
        return;
      }
      const justifyContent = justifyContentMap.get(justifyContentRaw)!;
      yoga.YGNodeStyleSetJustifyContent(yogaNode, justifyContent);
    },
  ],
  [
    "alignItems",
    (yogaNode, props) => {
      const alignItemsRaw = props.alignItems;
      if (alignItemsRaw === undefined) {
        return;
      }
      const alignItems = alignItemsMap.get(alignItemsRaw)!;
      yoga.YGNodeStyleSetAlignItems(yogaNode, alignItems);
    },
  ],
  [
    "alignSelf",
    (yogaNode, props) => {
      const alignSelfRaw = props.alignSelf;
      if (alignSelfRaw === undefined) {
        return;
      }
      const alignSelf = alignSelfMap.get(alignSelfRaw)!;
      yoga.YGNodeStyleSetAlignSelf(yogaNode, alignSelf);
    },
  ],
  [
    "width",
    (yogaNode, props) => {
      const width = props.width;
      if (width === undefined) {
        return;
      }
      yoga.YGNodeStyleSetWidth(yogaNode, width);
    },
  ],
  [
    "height",
    (yogaNode, props) => {
      const height = props.height;
      if (height === undefined) {
        return;
      }
      yoga.YGNodeStyleSetHeight(yogaNode, height);
    },
  ],
  [
    "margin",
    (yogaNode, props) => {
      const margin = props.margin;
      if (margin === undefined) {
        return;
      }
      if (margin === "auto") {
        yoga.YGNodeStyleSetMarginAuto(yogaNode, yoga.YGEdgeAll);
      } else {
        yoga.YGNodeStyleSetMargin(yogaNode, yoga.YGEdgeAll, margin);
      }
    },
  ],
  [
    "marginTop",
    (yogaNode, props) => {
      const marginTop = props.marginTop;
      if (marginTop === undefined) {
        return;
      }
      if (marginTop === "auto") {
        yoga.YGNodeStyleSetMarginAuto(yogaNode, yoga.YGEdgeTop);
      } else {
        yoga.YGNodeStyleSetMargin(yogaNode, yoga.YGEdgeTop, marginTop);
      }
    },
  ],
  [
    "marginBottom",
    (yogaNode, props) => {
      const marginBottom = props.marginBottom;
      if (marginBottom === undefined) {
        return;
      }
      if (marginBottom === "auto") {
        yoga.YGNodeStyleSetMarginAuto(yogaNode, yoga.YGEdgeBottom);
      } else {
        yoga.YGNodeStyleSetMargin(yogaNode, yoga.YGEdgeBottom, marginBottom);
      }
    },
  ],
  [
    "marginLeft",
    (yogaNode, props) => {
      const marginLeft = props.marginLeft;
      if (marginLeft === undefined) {
        return;
      }
      if (marginLeft === "auto") {
        yoga.YGNodeStyleSetMarginAuto(yogaNode, yoga.YGEdgeLeft);
      } else {
        yoga.YGNodeStyleSetMargin(yogaNode, yoga.YGEdgeLeft, marginLeft);
      }
    },
  ],
  [
    "marginRight",
    (yogaNode, props) => {
      const marginRight = props.marginRight;
      if (marginRight === undefined) {
        return;
      }
      if (marginRight === "auto") {
        yoga.YGNodeStyleSetMarginAuto(yogaNode, yoga.YGEdgeRight);
      } else {
        yoga.YGNodeStyleSetMargin(yogaNode, yoga.YGEdgeRight, marginRight);
      }
    },
  ],
  [
    "padding",
    (yogaNode, props) => {
      const padding = props.padding;
      if (padding === undefined) {
        return;
      }
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeAll, padding);
    },
  ],
  [
    "paddingTop",
    (yogaNode, props) => {
      const paddingTop = props.paddingTop;
      if (paddingTop === undefined) {
        return;
      }
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeTop, paddingTop);
    },
  ],
  [
    "paddingBottom",
    (yogaNode, props) => {
      const paddingBottom = props.paddingBottom;
      if (paddingBottom === undefined) {
        return;
      }
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeBottom, paddingBottom);
    },
  ],
  [
    "paddingLeft",
    (yogaNode, props) => {
      const paddingLeft = props.paddingLeft;
      if (paddingLeft === undefined) {
        return;
      }
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeLeft, paddingLeft);
    },
  ],
  [
    "paddingRight",
    (yogaNode, props) => {
      const paddingRight = props.paddingRight;
      if (paddingRight === undefined) {
        return;
      }
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeRight, paddingRight);
    },
  ],
  [
    "paddingHorizontal",
    (yogaNode, props) => {
      const paddingHorizontal = props.paddingHorizontal;
      if (paddingHorizontal === undefined) {
        return;
      }
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeHorizontal, paddingHorizontal);
    },
  ],
  [
    "paddingVertical",
    (yogaNode, props) => {
      const paddingVertical = props.paddingVertical;
      if (paddingVertical === undefined) {
        return;
      }
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeVertical, paddingVertical);
    },
  ],
  [
    "overflow",
    (yogaNode, props) => {
      const overflowRaw = props.overflow;
      if (overflowRaw === undefined) {
        // TODO: we cannot reset optional props back to undefined yet
        return;
      }
      const overflow = overflowMap.get(overflowRaw)!;
      yoga.YGNodeStyleSetOverflow(yogaNode, overflow);
    },
  ],
  [
    'borderWidth',
    (yogaNode, props, view) => {
      const borderWidth = props.borderWidth;
      if (borderWidth === undefined) {
        return;
      }
      yoga.YGNodeStyleSetBorder(yogaNode, yoga.YGEdgeAll, borderWidth);
      view.borderWidth = borderWidth;
    },
  ],
]);

export function applyYogaProps(
  view: View,
  props: YogaStyleProps | undefined,
  previousProps?: YogaStyleProps,
): void {
  if (props === undefined || props === previousProps) {
    return;
  }

  let yogaNode: YGNodeRef | undefined;
  let key: keyof YogaStyleProps;
  // A performance benchmark showed that Hermes favored scanning present keys
  // over Object.keys() allocations or checking every supported prop.
  for (key in props) {
    const value = props[key];
    const previousValue = previousProps?.[key];
    if (value === previousValue) {
      continue;
    }
    const setter = yogaPropSetters.get(key);
    if (setter === undefined) {
      continue;
    }
    if (yogaNode === undefined) {
      yogaNode = getViewYogaNode(view);
    }
    setter(yogaNode, props, view);
  }
}
