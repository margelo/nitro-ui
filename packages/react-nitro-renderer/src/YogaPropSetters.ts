import type {
  YGAlign,
  YGFlexDirection,
  YGJustify,
  YGNodeRef,
  YGOverflow,
  YGPositionType,
  YGWrap,
} from "react-nitro-yoga";
import type { View } from "./specs/View.nitro";
import type { StrictMap } from "./types/StrictMap";
import type { YogaStyleProps } from "./types/YogaStyleProps";
import { getViewYogaNode } from "./getViewYogaNode";

// Map lookups are faster than object/Record lookups in Hermes for these values.
const positionMap = new Map<YogaStyleProps["position"], YGPositionType>([
  ["static", yoga.YGPositionTypeStatic],
  ["relative", yoga.YGPositionTypeRelative],
  ["absolute", yoga.YGPositionTypeAbsolute],
]);

const flexDirectionMap = new Map<
  YogaStyleProps["flexDirection"],
  YGFlexDirection
>([
  ["column", yoga.YGFlexDirectionColumn],
  ["column-reverse", yoga.YGFlexDirectionColumnReverse],
  ["row", yoga.YGFlexDirectionRow],
  ["row-reverse", yoga.YGFlexDirectionRowReverse],
]);

const flexWrapMap = new Map<YogaStyleProps["flexWrap"], YGWrap>([
  ["nowrap", yoga.YGWrapNoWrap],
  ["wrap", yoga.YGWrapWrap],
  ["wrap-reverse", yoga.YGWrapWrapReverse],
]);

const alignItemsMap = new Map<YogaStyleProps["alignItems"], YGAlign>([
  ["flex-start", yoga.YGAlignFlexStart],
  ["center", yoga.YGAlignCenter],
  ["flex-end", yoga.YGAlignFlexEnd],
  ["stretch", yoga.YGAlignStretch],
  ["baseline", yoga.YGAlignBaseline],
]);

// Only alignSelf supports inheriting the parent's alignItems through "auto".
const alignSelfMap = new Map<YogaStyleProps["alignSelf"], YGAlign>([
  ["auto", yoga.YGAlignAuto],
  ...alignItemsMap,
]);

const justifyContentMap = new Map<YogaStyleProps["justifyContent"], YGJustify>([
  ["flex-start", yoga.YGJustifyFlexStart],
  ["center", yoga.YGJustifyCenter],
  ["flex-end", yoga.YGJustifyFlexEnd],
  ["space-between", yoga.YGJustifySpaceBetween],
  ["space-around", yoga.YGJustifySpaceAround],
  ["space-evenly", yoga.YGJustifySpaceEvenly],
]);

const overflowMap = new Map<YogaStyleProps["overflow"], YGOverflow>([
  ["visible", yoga.YGOverflowVisible],
  ["hidden", yoga.YGOverflowHidden],
  ["scroll", yoga.YGOverflowScroll],
]);

type YogaPropSetter = (yogaNode: YGNodeRef, props: YogaStyleProps, view: View) => void;

// Map is used as its faster than using plain object {}!
const StrictMap: StrictMap<keyof YogaStyleProps, YogaPropSetter> = Map;

const emptyYogaProps: YogaStyleProps = {};

// Yoga's C API uses NaN to unset scalar and edge values.
const yogaUndefined = Number.NaN;

export const yogaPropSetters = new StrictMap([
  [
    "position",
    (yogaNode, props) => {
      const position = positionMap.get(props.position) ?? yoga.YGPositionTypeRelative;
      yoga.YGNodeStyleSetPositionType(yogaNode, position);
    },
  ],
  [
    "top",
    (yogaNode, props) => {
      const top = props.top ?? yogaUndefined;
      yoga.YGNodeStyleSetPosition(yogaNode, yoga.YGEdgeTop, top);
    },
  ],
  [
    "right",
    (yogaNode, props) => {
      const right = props.right ?? yogaUndefined;
      yoga.YGNodeStyleSetPosition(yogaNode, yoga.YGEdgeRight, right);
    },
  ],
  [
    "bottom",
    (yogaNode, props) => {
      const bottom = props.bottom ?? yogaUndefined;
      yoga.YGNodeStyleSetPosition(yogaNode, yoga.YGEdgeBottom, bottom);
    },
  ],
  [
    "left",
    (yogaNode, props) => {
      const left = props.left ?? yogaUndefined;
      yoga.YGNodeStyleSetPosition(yogaNode, yoga.YGEdgeLeft, left);
    },
  ],
  [
    "flex",
    (yogaNode, props) => {
      const flex = props.flex ?? yogaUndefined;
      yoga.YGNodeStyleSetFlex(yogaNode, flex);
    },
  ],
  [
    "flexDirection",
    (yogaNode, props) => {
      const flexDirection =
        flexDirectionMap.get(props.flexDirection) ?? yoga.YGFlexDirectionColumn;
      yoga.YGNodeStyleSetFlexDirection(yogaNode, flexDirection);
    },
  ],
  [
    "flexWrap",
    (yogaNode, props) => {
      const wrapping = flexWrapMap.get(props.flexWrap) ?? yoga.YGWrapNoWrap;
      yoga.YGNodeStyleSetFlexWrap(yogaNode, wrapping);
    },
  ],
  [
    "gap",
    (yogaNode, props) => {
      const gap = props.gap ?? yogaUndefined;
      yoga.YGNodeStyleSetGap(yogaNode, yoga.YGGutterAll, gap);
    },
  ],
  [
    "rowGap",
    (yogaNode, props) => {
      const rowGap = props.rowGap ?? yogaUndefined;
      yoga.YGNodeStyleSetGap(yogaNode, yoga.YGGutterRow, rowGap);
    },
  ],
  [
    "columnGap",
    (yogaNode, props) => {
      const columnGap = props.columnGap ?? yogaUndefined;
      yoga.YGNodeStyleSetGap(yogaNode, yoga.YGGutterColumn, columnGap);
    },
  ],
  [
    "flexShrink",
    (yogaNode, props) => {
      const flexShrink = props.flexShrink ?? yogaUndefined;
      yoga.YGNodeStyleSetFlexShrink(yogaNode, flexShrink);
    },
  ],
  [
    "flexGrow",
    (yogaNode, props) => {
      const flexGrow = props.flexGrow ?? yogaUndefined;
      yoga.YGNodeStyleSetFlexGrow(yogaNode, flexGrow);
    },
  ],
  [
    "justifyContent",
    (yogaNode, props) => {
      const justifyContent =
        justifyContentMap.get(props.justifyContent) ?? yoga.YGJustifyFlexStart;
      yoga.YGNodeStyleSetJustifyContent(yogaNode, justifyContent);
    },
  ],
  [
    "alignItems",
    (yogaNode, props) => {
      const alignItems = alignItemsMap.get(props.alignItems) ?? yoga.YGAlignStretch;
      yoga.YGNodeStyleSetAlignItems(yogaNode, alignItems);
    },
  ],
  [
    "alignSelf",
    (yogaNode, props) => {
      const alignSelf = alignSelfMap.get(props.alignSelf) ?? yoga.YGAlignAuto;
      yoga.YGNodeStyleSetAlignSelf(yogaNode, alignSelf);
    },
  ],
  [
    "width",
    (yogaNode, props) => {
      const width = props.width;
      if (width === undefined) {
        yoga.YGNodeStyleSetWidthAuto(yogaNode);
      } else {
        yoga.YGNodeStyleSetWidth(yogaNode, width);
      }
    },
  ],
  [
    "height",
    (yogaNode, props) => {
      const height = props.height;
      if (height === undefined) {
        yoga.YGNodeStyleSetHeightAuto(yogaNode);
      } else {
        yoga.YGNodeStyleSetHeight(yogaNode, height);
      }
    },
  ],
  [
    "margin",
    (yogaNode, props) => {
      const margin = props.margin ?? yogaUndefined;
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
      const marginTop = props.marginTop ?? yogaUndefined;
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
      const marginBottom = props.marginBottom ?? yogaUndefined;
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
      const marginLeft = props.marginLeft ?? yogaUndefined;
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
      const marginRight = props.marginRight ?? yogaUndefined;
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
      const padding = props.padding ?? yogaUndefined;
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeAll, padding);
    },
  ],
  [
    "paddingTop",
    (yogaNode, props) => {
      const paddingTop = props.paddingTop ?? yogaUndefined;
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeTop, paddingTop);
    },
  ],
  [
    "paddingBottom",
    (yogaNode, props) => {
      const paddingBottom = props.paddingBottom ?? yogaUndefined;
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeBottom, paddingBottom);
    },
  ],
  [
    "paddingLeft",
    (yogaNode, props) => {
      const paddingLeft = props.paddingLeft ?? yogaUndefined;
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeLeft, paddingLeft);
    },
  ],
  [
    "paddingRight",
    (yogaNode, props) => {
      const paddingRight = props.paddingRight ?? yogaUndefined;
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeRight, paddingRight);
    },
  ],
  [
    "paddingHorizontal",
    (yogaNode, props) => {
      const paddingHorizontal = props.paddingHorizontal ?? yogaUndefined;
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeHorizontal, paddingHorizontal);
    },
  ],
  [
    "paddingVertical",
    (yogaNode, props) => {
      const paddingVertical = props.paddingVertical ?? yogaUndefined;
      yoga.YGNodeStyleSetPadding(yogaNode, yoga.YGEdgeVertical, paddingVertical);
    },
  ],
  [
    "overflow",
    (yogaNode, props) => {
      const overflow = overflowMap.get(props.overflow) ?? yoga.YGOverflowVisible;
      yoga.YGNodeStyleSetOverflow(yogaNode, overflow);
    },
  ],
  [
    'borderWidth',
    (yogaNode, props, view) => {
      const borderWidth = props.borderWidth;
      const yogaBorderWidth = borderWidth ?? yogaUndefined;
      yoga.YGNodeStyleSetBorder(yogaNode, yoga.YGEdgeAll, yogaBorderWidth);
      view.borderWidth = borderWidth;
    },
  ],
]);

export function applyYogaProps(
  view: View,
  props: YogaStyleProps | undefined,
  previousProps?: YogaStyleProps,
): void {
  if (props === previousProps) {
    return;
  }
  const nextProps = props ?? emptyYogaProps;

  let yogaNode: YGNodeRef | undefined;
  let key: keyof YogaStyleProps;
  // A performance benchmark showed that Hermes favored scanning present keys
  // over Object.keys() allocations or checking every supported prop.
  for (key in nextProps) {
    const value = nextProps[key];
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
    setter(yogaNode, nextProps, view);
  }

  if (previousProps == null) {
    return;
  }
  for (key in previousProps) {
    if (key in nextProps || previousProps[key] === undefined) {
      continue;
    }
    const setter = yogaPropSetters.get(key);
    if (setter === undefined) {
      continue;
    }
    if (yogaNode === undefined) {
      yogaNode = getViewYogaNode(view);
    }
    setter(yogaNode, nextProps, view);
  }
}
