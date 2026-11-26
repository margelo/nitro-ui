// Generated public types. Import in the app, not the native compilation.
declare const pointer: unique symbol;
type Pointer<Record extends string, Const extends boolean> = {
  readonly [pointer]: readonly [Record, Const];
};

export type SLNodeRef = Pointer<"struct SLNode", false>;
export type size_t = number;
export type SLFlexDirection = 0 | 1 | 2 | 3;
export type SLJustification = 0 | 1 | 2 | 3 | 4 | 5;
export type SLAlignment = 0 | 1 | 2 | 3 | 4 | 5;
export type SLPositionType = 0 | 1;
export type SLEdge = 0 | 1 | 2 | 3;

export interface API {
  SLNullNode(): SLNodeRef;
  SLNodeFromHandle(_pointerBits: number): SLNodeRef;
  SLParent(_node: SLNodeRef): SLNodeRef;
  SLFirstChild(_node: SLNodeRef): SLNodeRef;
  SLNextSibling(_node: SLNodeRef): SLNodeRef;
  SLChildCount(_node: SLNodeRef): size_t;
  SLAppendChild(_parent: SLNodeRef, _child: SLNodeRef): void;
  SLInsertBefore(_parent: SLNodeRef, _child: SLNodeRef, _before: SLNodeRef): void;
  SLRemoveChild(_parent: SLNodeRef, _child: SLNodeRef): void;
  SLSolve(_root: SLNodeRef, _width: number, _height: number): void;
  SLApplyLayout(_root: SLNodeRef): void;
  SLSetWidth(_node: SLNodeRef, _points: number): void;
  SLSetHeight(_node: SLNodeRef, _points: number): void;
  SLSetFlexGrow(_node: SLNodeRef, _value: number): void;
  SLSetFlexShrink(_node: SLNodeRef, _value: number): void;
  SLSetFlexBasis(_node: SLNodeRef, _points: number): void;
  SLSetFlexDirection(_node: SLNodeRef, _direction: SLFlexDirection): void;
  SLSetJustifyContent(_node: SLNodeRef, _justification: SLJustification): void;
  SLSetAlignItems(_node: SLNodeRef, _alignment: SLAlignment): void;
  SLSetAlignSelf(_node: SLNodeRef, _alignment: SLAlignment): void;
  SLSetPositionType(_node: SLNodeRef, _type: SLPositionType): void;
  SLSetInset(_node: SLNodeRef, _edge: SLEdge, _points: number): void;
  SLSetMargin(_node: SLNodeRef, _edge: SLEdge, _points: number): void;
  SLSetPadding(_node: SLNodeRef, _edge: SLEdge, _points: number): void;
  SLSetBorder(_node: SLNodeRef, _edge: SLEdge, _points: number): void;
  readonly SLColumn: 0;
  readonly SLRow: 1;
  readonly SLRowReverse: 2;
  readonly SLColumnReverse: 3;
  readonly SLJustifyStart: 0;
  readonly SLJustifyCenter: 1;
  readonly SLJustifyEnd: 2;
  readonly SLJustifySpaceBetween: 3;
  readonly SLJustifySpaceAround: 4;
  readonly SLJustifySpaceEvenly: 5;
  readonly SLAlignAuto: 0;
  readonly SLAlignStretch: 1;
  readonly SLAlignStart: 2;
  readonly SLAlignEnd: 3;
  readonly SLAlignCenter: 4;
  readonly SLAlignBaseline: 5;
  readonly SLAbsolute: 0;
  readonly SLRelative: 1;
  readonly SLLeft: 0;
  readonly SLRight: 1;
  readonly SLTop: 2;
  readonly SLBottom: 3;
}

declare global {
  var starlight: API;
}
