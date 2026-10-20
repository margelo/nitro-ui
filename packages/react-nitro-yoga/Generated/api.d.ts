// Generated public types. Import in the app, not the native compilation.
declare const pointer: unique symbol;
type Pointer<Record extends string, Const extends boolean> = {
  readonly [pointer]: readonly [Record, Const];
};

export type YGNodeRef = Pointer<"struct YGNode", false>;
export type size_t = number;
export type YGNodeConstRef = Pointer<"struct YGNode", boolean>;
export type YGOverflow = 0 | 1 | 2;
export type YGEdge = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type YGJustify = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
export type YGAlign = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export type YGFlexDirection = 0 | 1 | 2 | 3;
export type YGDirection = 0 | 1 | 2;

export interface API {
  YGNodeNew(): YGNodeRef;
  YGNodeFreeRecursive(_node: YGNodeRef): void;
  YGNodeInsertChild(_node: YGNodeRef, _child: YGNodeRef, _index: size_t): void;
  YGNodeGetChildCount(_node: YGNodeConstRef): size_t;
  YGNodeRemoveChild(_node: YGNodeRef, _child: YGNodeRef): void;
  YGNodeGetChild(_node: YGNodeRef, _index: size_t): YGNodeRef;
  YGNodeStyleSetWidth(_node: YGNodeRef, _width: number): void;
  YGNodeStyleSetWidthAuto(_node: YGNodeRef): void;
  YGNodeStyleSetHeight(_node: YGNodeRef, _height: number): void;
  YGNodeStyleSetHeightAuto(_node: YGNodeRef): void;
  YGNodeStyleSetFlex(_node: YGNodeRef, _flex: number): void;
  YGNodeStyleSetFlexShrink(_node: YGNodeRef, _flexShrink: number): void;
  YGNodeStyleSetFlexGrow(_node: YGNodeRef, _flexGrow: number): void;
  YGNodeStyleSetOverflow(_node: YGNodeRef, _overflow: YGOverflow): void;
  YGNodeStyleSetMargin(_node: YGNodeRef, _edge: YGEdge, _margin: number): void;
  YGNodeStyleSetMarginAuto(_node: YGNodeRef, _edge: YGEdge): void;
  YGNodeStyleSetPadding(_node: YGNodeRef, _edge: YGEdge, _padding: number): void;
  YGNodeStyleSetJustifyContent(_node: YGNodeRef, _justifyContent: YGJustify): void;
  YGNodeStyleSetAlignItems(_node: YGNodeRef, _alignItems: YGAlign): void;
  YGNodeStyleSetAlignSelf(_node: YGNodeRef, _alignSelf: YGAlign): void;
  YGNodeStyleSetFlexDirection(_node: YGNodeRef, _flexDirection: YGFlexDirection): void;
  YGNodeStyleSetBorder(_node: YGNodeRef, _edge: YGEdge, _border: number): void;
  YGNodeCalculateLayout(_node: YGNodeRef, _availableWidth: number, _availableHeight: number, _ownerDirection: YGDirection): void;
  YGNodeGetHasNewLayout(_node: YGNodeConstRef): boolean;
  YGNodeSetHasNewLayout(_node: YGNodeRef, _hasNewLayout: boolean): void;
  YGNodeLayoutGetWidth(_node: YGNodeConstRef): number;
  YGNodeLayoutGetHeight(_node: YGNodeConstRef): number;
  YGNodeLayoutGetLeft(_node: YGNodeConstRef): number;
  YGNodeLayoutGetTop(_node: YGNodeConstRef): number;
  YGNodeSetIsReferenceBaseline(_node: YGNodeRef, _isReferenceBaseline: boolean): void;
  YGNodeIsReferenceBaseline(_node: YGNodeConstRef): boolean;
  YGNodeGetOwner(_node: YGNodeRef): YGNodeRef;
  readonly YGOverflowVisible: 0;
  readonly YGOverflowHidden: 1;
  readonly YGOverflowScroll: 2;
  readonly YGEdgeLeft: 0;
  readonly YGEdgeTop: 1;
  readonly YGEdgeRight: 2;
  readonly YGEdgeBottom: 3;
  readonly YGEdgeStart: 4;
  readonly YGEdgeEnd: 5;
  readonly YGEdgeHorizontal: 6;
  readonly YGEdgeVertical: 7;
  readonly YGEdgeAll: 8;
  readonly YGJustifyAuto: 0;
  readonly YGJustifyFlexStart: 1;
  readonly YGJustifyCenter: 2;
  readonly YGJustifyFlexEnd: 3;
  readonly YGJustifySpaceBetween: 4;
  readonly YGJustifySpaceAround: 5;
  readonly YGJustifySpaceEvenly: 6;
  readonly YGJustifyStretch: 7;
  readonly YGJustifyStart: 8;
  readonly YGJustifyEnd: 9;
  readonly YGAlignAuto: 0;
  readonly YGAlignFlexStart: 1;
  readonly YGAlignCenter: 2;
  readonly YGAlignFlexEnd: 3;
  readonly YGAlignStretch: 4;
  readonly YGAlignBaseline: 5;
  readonly YGAlignSpaceBetween: 6;
  readonly YGAlignSpaceAround: 7;
  readonly YGAlignSpaceEvenly: 8;
  readonly YGAlignStart: 9;
  readonly YGAlignEnd: 10;
  readonly YGFlexDirectionColumn: 0;
  readonly YGFlexDirectionColumnReverse: 1;
  readonly YGFlexDirectionRow: 2;
  readonly YGFlexDirectionRowReverse: 3;
  readonly YGDirectionInherit: 0;
  readonly YGDirectionLTR: 1;
  readonly YGDirectionRTL: 2;
}

declare global {
  var yoga: API;
}
