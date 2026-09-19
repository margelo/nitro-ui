// Generated native API types. Include only when checking native.ts.
import type {} from "react-nitro-ffigen/hermes";

declare global {
  var yoga: {
    YGNodeNew: () => c_ptr;
    YGNodeFreeRecursive: (_node: c_ptr) => void;
    YGNodeInsertChild: (_node: c_ptr, _child: c_ptr, _index: number) => void;
    YGNodeGetChildCount: (_node: c_ptr) => number;
    YGNodeRemoveChild: (_node: c_ptr, _child: c_ptr) => void;
    YGNodeGetChild: (_node: c_ptr, _index: number) => c_ptr;
    YGNodeStyleSetWidth: (_node: c_ptr, _width: number) => void;
    YGNodeStyleSetHeight: (_node: c_ptr, _height: number) => void;
    YGNodeStyleSetFlex: (_node: c_ptr, _flex: number) => void;
    YGNodeStyleSetJustifyContent: (_node: c_ptr, _justifyContent: number) => void;
    YGNodeStyleSetAlignItems: (_node: c_ptr, _alignItems: number) => void;
    YGNodeStyleSetAlignSelf: (_node: c_ptr, _alignSelf: number) => void;
    YGNodeStyleSetFlexDirection: (_node: c_ptr, _flexDirection: number) => void;
    YGNodeCalculateLayout: (_node: c_ptr, _availableWidth: number, _availableHeight: number, _ownerDirection: number) => void;
    YGNodeGetHasNewLayout: (_node: c_ptr) => boolean;
    YGNodeSetHasNewLayout: (_node: c_ptr, _hasNewLayout: boolean) => void;
    YGNodeLayoutGetWidth: (_node: c_ptr) => number;
    YGNodeLayoutGetHeight: (_node: c_ptr) => number;
    YGNodeLayoutGetLeft: (_node: c_ptr) => number;
    YGNodeLayoutGetTop: (_node: c_ptr) => number;
    YGNodeSetIsReferenceBaseline: (_node: c_ptr, _isReferenceBaseline: boolean) => void;
    YGNodeIsReferenceBaseline: (_node: c_ptr) => boolean;
    YGJustifyAuto: number;
    YGJustifyFlexStart: number;
    YGJustifyCenter: number;
    YGJustifyFlexEnd: number;
    YGJustifySpaceBetween: number;
    YGJustifySpaceAround: number;
    YGJustifySpaceEvenly: number;
    YGJustifyStretch: number;
    YGJustifyStart: number;
    YGJustifyEnd: number;
    YGAlignAuto: number;
    YGAlignFlexStart: number;
    YGAlignCenter: number;
    YGAlignFlexEnd: number;
    YGAlignStretch: number;
    YGAlignBaseline: number;
    YGAlignSpaceBetween: number;
    YGAlignSpaceAround: number;
    YGAlignSpaceEvenly: number;
    YGAlignStart: number;
    YGAlignEnd: number;
    YGFlexDirectionColumn: number;
    YGFlexDirectionColumnReverse: number;
    YGFlexDirectionRow: number;
    YGFlexDirectionRowReverse: number;
    YGDirectionInherit: number;
    YGDirectionLTR: number;
    YGDirectionRTL: number;
  };
}
