import type {
  YGAlign,
  YGFlexDirection,
  YGJustify,
} from "react-nitro-yoga";
import type { View } from "./specs/View.nitro";
import type { YogaStyleProps } from "./types/YogaStyleProps";
import { getViewYogaNode } from "./components/View";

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

type YogaPropSetter = (view: View, props: YogaStyleProps) => void;

export const yogaPropSetters = new Map<keyof YogaStyleProps, YogaPropSetter>([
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
    const setter = yogaPropSetters.get(key);
    if (setter === undefined) {
      // TODO: add this with __DEV__ check, which will be compiled out in release builds!
      continue;
    }
    setter(view, props);
  }
}
