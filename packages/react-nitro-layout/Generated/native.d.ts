// Generated native API types. Include only when checking native.ts.
import type {} from "react-nitro-ffigen/hermes";

declare global {
  var nitroLayout: {
    NLNullNode: () => c_ptr;
    NLNodeFromHandle: (_pointerBits: number) => c_ptr;
    NLParent: (_node: c_ptr) => c_ptr;
    NLFirstChild: (_node: c_ptr) => c_ptr;
    NLNextSibling: (_node: c_ptr) => c_ptr;
    NLChildCount: (_node: c_ptr) => number;
    NLAppendChild: (_parent: c_ptr, _child: c_ptr) => void;
    NLInsertBefore: (_parent: c_ptr, _child: c_ptr, _before: c_ptr) => void;
    NLRemoveChild: (_parent: c_ptr, _child: c_ptr) => void;
    NLSolve: (_root: c_ptr, _width: number, _height: number) => void;
    NLApplyLayout: (_root: c_ptr) => void;
    NLSetWidth: (_node: c_ptr, _points: number) => void;
    NLSetHeight: (_node: c_ptr, _points: number) => void;
    NLSetFlexGrow: (_node: c_ptr, _value: number) => void;
    NLSetFlexShrink: (_node: c_ptr, _value: number) => void;
    NLSetFlexBasis: (_node: c_ptr, _points: number) => void;
    NLSetFlexDirection: (_node: c_ptr, _direction: number) => void;
    NLSetJustifyContent: (_node: c_ptr, _justification: number) => void;
    NLSetAlignItems: (_node: c_ptr, _alignment: number) => void;
    NLSetAlignSelf: (_node: c_ptr, _alignment: number) => void;
    NLSetPositionType: (_node: c_ptr, _type: number) => void;
    NLSetOverflow: (_node: c_ptr, _value: number) => void;
    NLSetInset: (_node: c_ptr, _edge: number, _points: number) => void;
    NLSetMargin: (_node: c_ptr, _edge: number, _points: number) => void;
    NLSetPadding: (_node: c_ptr, _edge: number, _points: number) => void;
    NLSetBorder: (_node: c_ptr, _edge: number, _points: number) => void;
    NLColumn: number;
    NLRow: number;
    NLRowReverse: number;
    NLColumnReverse: number;
    NLJustifyStart: number;
    NLJustifyCenter: number;
    NLJustifyEnd: number;
    NLJustifySpaceBetween: number;
    NLJustifySpaceAround: number;
    NLJustifySpaceEvenly: number;
    NLAlignAuto: number;
    NLAlignStretch: number;
    NLAlignStart: number;
    NLAlignEnd: number;
    NLAlignCenter: number;
    NLAlignBaseline: number;
    NLAbsolute: number;
    NLRelative: number;
    NLStatic: number;
    NLOverflowVisible: number;
    NLOverflowHidden: number;
    NLOverflowScroll: number;
    NLLeft: number;
    NLRight: number;
    NLTop: number;
    NLBottom: number;
  };
}
