// Generated native API types. Include only when checking native.ts.
import type {} from "react-nitro-ffigen/hermes";

declare global {
  var yoga: {
    YGNodeNew: () => c_ptr;
    YGNodeFreeRecursive: (_node: c_ptr) => void;
    YGNodeInsertChild: (_node: c_ptr, _child: c_ptr, _index: number) => void;
    YGNodeGetChildCount: (_node: c_ptr) => number;
    YGNodeStyleSetWidth: (_node: c_ptr, _width: number) => void;
    YGNodeStyleSetHeight: (_node: c_ptr, _height: number) => void;
    YGNodeStyleSetFlexDirection: (_node: c_ptr, _flexDirection: number) => void;
    YGNodeCalculateLayout: (_node: c_ptr, _availableWidth: number, _availableHeight: number, _ownerDirection: number) => void;
    YGNodeLayoutGetWidth: (_node: c_ptr) => number;
    YGNodeLayoutGetHeight: (_node: c_ptr) => number;
    YGNodeLayoutGetLeft: (_node: c_ptr) => number;
    YGNodeLayoutGetTop: (_node: c_ptr) => number;
    YGNodeSetIsReferenceBaseline: (_node: c_ptr, _isReferenceBaseline: boolean) => void;
    YGNodeIsReferenceBaseline: (_node: c_ptr) => boolean;
    YGFlexDirectionColumn: number;
    YGFlexDirectionColumnReverse: number;
    YGFlexDirectionRow: number;
    YGFlexDirectionRowReverse: number;
    YGDirectionInherit: number;
    YGDirectionLTR: number;
    YGDirectionRTL: number;
  };
}
