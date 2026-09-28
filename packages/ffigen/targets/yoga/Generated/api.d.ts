// Generated public types. Include in the app, not the native compilation.
declare namespace yogaTypes {
  const pointer: unique symbol;
  type Pointer<Record extends string, Const extends boolean> = {
    readonly [pointer]: readonly [Record, Const];
  };
  type YGNodeRef = Pointer<"struct YGNode", false>;
  type size_t = number;
  type YGNodeConstRef = Pointer<"struct YGNode", boolean>;
  type YGFlexDirection = 0 | 1 | 2 | 3;
  type YGDirection = 0 | 1 | 2;
  interface API {
    YGNodeNew(): YGNodeRef;
    YGNodeFreeRecursive(_node: YGNodeRef): void;
    YGNodeInsertChild(_node: YGNodeRef, _child: YGNodeRef, _index: size_t): void;
    YGNodeGetChildCount(_node: YGNodeConstRef): size_t;
    YGNodeStyleSetWidth(_node: YGNodeRef, _width: number): void;
    YGNodeStyleSetHeight(_node: YGNodeRef, _height: number): void;
    YGNodeStyleSetFlexDirection(_node: YGNodeRef, _flexDirection: YGFlexDirection): void;
    YGNodeCalculateLayout(_node: YGNodeRef, _availableWidth: number, _availableHeight: number, _ownerDirection: YGDirection): void;
    YGNodeLayoutGetWidth(_node: YGNodeConstRef): number;
    YGNodeLayoutGetHeight(_node: YGNodeConstRef): number;
    YGNodeLayoutGetLeft(_node: YGNodeConstRef): number;
    YGNodeLayoutGetTop(_node: YGNodeConstRef): number;
    YGNodeSetIsReferenceBaseline(_node: YGNodeRef, _isReferenceBaseline: boolean): void;
    YGNodeIsReferenceBaseline(_node: YGNodeConstRef): boolean;
    readonly YGFlexDirectionColumn: 0;
    readonly YGFlexDirectionColumnReverse: 1;
    readonly YGFlexDirectionRow: 2;
    readonly YGFlexDirectionRowReverse: 3;
    readonly YGDirectionInherit: 0;
    readonly YGDirectionLTR: 1;
    readonly YGDirectionRTL: 2;
  }
}
declare var yoga: yogaTypes.API;
