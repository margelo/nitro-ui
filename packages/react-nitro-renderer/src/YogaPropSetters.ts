import type {
  YGAlign,
  YGFlexDirection,
  YGJustify,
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

type YogaPropSetter = (view: View, props: YogaStyleProps) => void;

// Map is used as its faster than using plain object {}!
const StrictMap: StrictMap<keyof YogaStyleProps, YogaPropSetter> = Map;

export const yogaPropSetters = new StrictMap([
  [
    "flex",
    (view, props) => {
      const flex = props.flex;
      if (flex === undefined) {
        return;
      }
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetFlex(viewYogaNode, flex);
    },
  ],
  [
    "flexDirection",
    (view, props) => {
      const flexDirectionRaw = props.flexDirection;
      if (flexDirectionRaw === undefined) {
        return;
      }
      const flexDirection = flexDirectionMap.get(flexDirectionRaw)!;
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetFlexDirection(viewYogaNode, flexDirection);
    },
  ],
  [
    "flexShrink",
    (view, props) => {
      const flexShrink = props.flexShrink;
      if (flexShrink === undefined) {
        return;
      }
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetFlexShrink(viewYogaNode, flexShrink);
    },
  ],
  [
    "flexGrow",
    (view, props) => {
      const flexGrow = props.flexGrow;
      if (flexGrow === undefined) {
        return;
      }
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetFlexGrow(viewYogaNode, flexGrow);
    },
  ],
  [
    "justifyContent",
    (view, props) => {
      const justifyContentRaw = props.justifyContent;
      if (justifyContentRaw === undefined) {
        return;
      }
      const justifyContent = justifyContentMap.get(justifyContentRaw)!;
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetJustifyContent(viewYogaNode, justifyContent);
    },
  ],
  [
    "alignItems",
    (view, props) => {
      const alignItemsRaw = props.alignItems;
      if (alignItemsRaw === undefined) {
        return;
      }
      const alignItems = alignItemsMap.get(alignItemsRaw)!;
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetAlignItems(viewYogaNode, alignItems);
    },
  ],
  [
    "alignSelf",
    (view, props) => {
      const alignSelfRaw = props.alignSelf;
      if (alignSelfRaw === undefined) {
        return;
      }
      const alignSelf = alignSelfMap.get(alignSelfRaw)!;
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetAlignSelf(viewYogaNode, alignSelf);
    },
  ],
  [
    "width",
    (view, props) => {
      const width = props.width;
      if (width === undefined) {
        return;
      }
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetWidth(viewYogaNode, width);
    },
  ],
  [
    "height",
    (view, props) => {
      const height = props.height;
      if (height === undefined) {
        return;
      }
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetHeight(viewYogaNode, height);
    },
  ],
  [
    "margin",
    (view, props) => {
      const margin = props.margin;
      if (margin === undefined) {
        return;
      }
      const viewYogaNode = getViewYogaNode(view);
      if (margin === "auto") {
        yoga.YGNodeStyleSetMarginAuto(viewYogaNode, yoga.YGEdgeAll);
      } else {
        yoga.YGNodeStyleSetMargin(viewYogaNode, yoga.YGEdgeAll, margin);
      }
    },
  ],
  [
    "marginTop",
    (view, props) => {
      const marginTop = props.marginTop;
      if (marginTop === undefined) {
        return;
      }
      const viewYogaNode = getViewYogaNode(view);
      if (marginTop === "auto") {
        yoga.YGNodeStyleSetMarginAuto(viewYogaNode, yoga.YGEdgeTop);
      } else {
        yoga.YGNodeStyleSetMargin(viewYogaNode, yoga.YGEdgeTop, marginTop);
      }
    },
  ],
  [
    "marginBottom",
    (view, props) => {
      const marginBottom = props.marginBottom;
      if (marginBottom === undefined) {
        return;
      }
      const viewYogaNode = getViewYogaNode(view);
      if (marginBottom === "auto") {
        yoga.YGNodeStyleSetMarginAuto(viewYogaNode, yoga.YGEdgeBottom);
      } else {
        yoga.YGNodeStyleSetMargin(viewYogaNode, yoga.YGEdgeBottom, marginBottom);
      }
    },
  ],
  [
    "marginLeft",
    (view, props) => {
      const marginLeft = props.marginLeft;
      if (marginLeft === undefined) {
        return;
      }
      const viewYogaNode = getViewYogaNode(view);
      if (marginLeft === "auto") {
        yoga.YGNodeStyleSetMarginAuto(viewYogaNode, yoga.YGEdgeLeft);
      } else {
        yoga.YGNodeStyleSetMargin(viewYogaNode, yoga.YGEdgeLeft, marginLeft);
      }
    },
  ],
  [
    "marginRight",
    (view, props) => {
      const marginRight = props.marginRight;
      if (marginRight === undefined) {
        return;
      }
      const viewYogaNode = getViewYogaNode(view);
      if (marginRight === "auto") {
        yoga.YGNodeStyleSetMarginAuto(viewYogaNode, yoga.YGEdgeRight);
      } else {
        yoga.YGNodeStyleSetMargin(viewYogaNode, yoga.YGEdgeRight, marginRight);
      }
    },
  ],
  [
    "overflow",
    (view, props) => {
      const overflowRaw = props.overflow;
      if (overflowRaw === undefined) {
        // TODO: we cannot reset optional props back to undefined yet
        return;
      }
      const overflow = overflowMap.get(overflowRaw)!;
      const viewYogaNode = getViewYogaNode(view);
      yoga.YGNodeStyleSetOverflow(viewYogaNode, overflow);
    },
  ],
]);

export function applyYogaProps(
  view: View,
  props: YogaStyleProps | undefined,
): void {
  if (props === undefined) {
    return;
  }
  let key: keyof YogaStyleProps;
  for (key in props) {
    const setter = yogaPropSetters.get(key)!;
    setter(view, props);
  }
}
