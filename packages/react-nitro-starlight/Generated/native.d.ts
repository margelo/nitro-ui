// Generated native API types. Include only when checking native.ts.
import type {} from "react-nitro-ffigen/hermes";

declare global {
  var starlight: {
    SLNullNode: () => c_ptr;
    SLNodeFromHandle: (_pointerBits: number) => c_ptr;
    SLParent: (_node: c_ptr) => c_ptr;
    SLFirstChild: (_node: c_ptr) => c_ptr;
    SLNextSibling: (_node: c_ptr) => c_ptr;
    SLChildCount: (_node: c_ptr) => number;
    SLAppendChild: (_parent: c_ptr, _child: c_ptr) => void;
    SLInsertBefore: (_parent: c_ptr, _child: c_ptr, _before: c_ptr) => void;
    SLRemoveChild: (_parent: c_ptr, _child: c_ptr) => void;
    SLSolve: (_root: c_ptr, _width: number, _height: number) => void;
    SLApplyLayout: (_root: c_ptr) => void;
    SLSetWidth: (_node: c_ptr, _points: number) => void;
    SLSetHeight: (_node: c_ptr, _points: number) => void;
    SLSetFlexGrow: (_node: c_ptr, _value: number) => void;
    SLSetFlexShrink: (_node: c_ptr, _value: number) => void;
    SLSetFlexBasis: (_node: c_ptr, _points: number) => void;
    SLSetFlexDirection: (_node: c_ptr, _direction: number) => void;
    SLSetJustifyContent: (_node: c_ptr, _justification: number) => void;
    SLSetAlignItems: (_node: c_ptr, _alignment: number) => void;
    SLSetAlignSelf: (_node: c_ptr, _alignment: number) => void;
    SLSetPositionType: (_node: c_ptr, _type: number) => void;
    SLSetInset: (_node: c_ptr, _edge: number, _points: number) => void;
    SLSetMargin: (_node: c_ptr, _edge: number, _points: number) => void;
    SLSetPadding: (_node: c_ptr, _edge: number, _points: number) => void;
    SLSetBorder: (_node: c_ptr, _edge: number, _points: number) => void;
    SLColumn: number;
    SLRow: number;
    SLRowReverse: number;
    SLColumnReverse: number;
    SLJustifyStart: number;
    SLJustifyCenter: number;
    SLJustifyEnd: number;
    SLJustifySpaceBetween: number;
    SLJustifySpaceAround: number;
    SLJustifySpaceEvenly: number;
    SLAlignAuto: number;
    SLAlignStretch: number;
    SLAlignStart: number;
    SLAlignEnd: number;
    SLAlignCenter: number;
    SLAlignBaseline: number;
    SLAbsolute: number;
    SLRelative: number;
    SLLeft: number;
    SLRight: number;
    SLTop: number;
    SLBottom: number;
  };
}
