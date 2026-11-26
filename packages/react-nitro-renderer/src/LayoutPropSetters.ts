import type { SLAlignment, SLFlexDirection, SLJustification, SLNodeRef } from 'react-nitro-starlight'
import type { View } from './specs/View.nitro'
import type { LayoutStyleProps } from './types/LayoutStyleProps'
import { getViewLayoutNode } from './getViewLayoutNode'

const directions = new Map<LayoutStyleProps['flexDirection'], SLFlexDirection>([
  ['row', starlight.SLRow],
  ['row-reverse', starlight.SLRowReverse],
  ['column', starlight.SLColumn],
  ['column-reverse', starlight.SLColumnReverse],
])
const alignments = new Map<LayoutStyleProps['alignSelf'], SLAlignment>([
  ['auto', starlight.SLAlignAuto],
  ['stretch', starlight.SLAlignStretch],
  ['flex-start', starlight.SLAlignStart],
  ['flex-end', starlight.SLAlignEnd],
  ['center', starlight.SLAlignCenter],
  ['baseline', starlight.SLAlignBaseline],
])
const justifications = new Map<LayoutStyleProps['justifyContent'], SLJustification>([
  ['flex-start', starlight.SLJustifyStart],
  ['center', starlight.SLJustifyCenter],
  ['flex-end', starlight.SLJustifyEnd],
  ['space-between', starlight.SLJustifySpaceBetween],
  ['space-around', starlight.SLJustifySpaceAround],
  ['space-evenly', starlight.SLJustifySpaceEvenly],
])

const emptyLayout: LayoutStyleProps = {}

// Mark the physical edges affected by a shorthand once, even when individual
// edges change in the same commit. Explicit edges take precedence.
const enum Field {
  Width = 1,
  Height = 1 << 1,
  Grow = 1 << 2,
  Shrink = 1 << 3,
  Basis = 1 << 4,
  Direction = 1 << 5,
  Justify = 1 << 6,
  Items = 1 << 7,
  Self = 1 << 8,
  Position = 1 << 9,
  Left = 1 << 10,
  Right = 1 << 11,
  Top = 1 << 12,
  Bottom = 1 << 13,
  MarginLeft = 1 << 14,
  MarginRight = 1 << 15,
  MarginTop = 1 << 16,
  MarginBottom = 1 << 17,
  PaddingLeft = 1 << 18,
  PaddingRight = 1 << 19,
  PaddingTop = 1 << 20,
  PaddingBottom = 1 << 21,
  Border = 1 << 22,
  Overflow = 1 << 23,
}
const fields: Record<keyof LayoutStyleProps, number> = {
  width: Field.Width,
  height: Field.Height,
  flex: Field.Grow | Field.Shrink | Field.Basis,
  flexGrow: Field.Grow,
  flexShrink: Field.Shrink,
  flexDirection: Field.Direction,
  justifyContent: Field.Justify,
  alignItems: Field.Items,
  alignSelf: Field.Self,
  position: Field.Position,
  left: Field.Left,
  right: Field.Right,
  top: Field.Top,
  bottom: Field.Bottom,
  marginLeft: Field.MarginLeft,
  marginRight: Field.MarginRight,
  marginTop: Field.MarginTop,
  marginBottom: Field.MarginBottom,
  margin: Field.MarginLeft | Field.MarginRight | Field.MarginTop | Field.MarginBottom,
  paddingLeft: Field.PaddingLeft,
  paddingRight: Field.PaddingRight,
  paddingTop: Field.PaddingTop,
  paddingBottom: Field.PaddingBottom,
  paddingHorizontal: Field.PaddingLeft | Field.PaddingRight,
  paddingVertical: Field.PaddingTop | Field.PaddingBottom,
  padding: Field.PaddingLeft | Field.PaddingRight | Field.PaddingTop | Field.PaddingBottom,
  borderWidth: Field.Border,
  overflow: Field.Overflow,
}

function marginPoints(value: number | 'auto' | undefined): number {
  return value === 'auto' ? Number.NaN : value ?? 0
}

export function applyLayoutProps(view: View, props?: LayoutStyleProps, previousProps?: LayoutStyleProps): void {
  if (props === previousProps) return
  const next = props ?? emptyLayout
  const previous = previousProps ?? emptyLayout
  let changed = 0
  let key: keyof LayoutStyleProps
  for (key in next) {
    if (next[key] !== previous[key]) changed |= fields[key]
  }
  for (key in previous) {
    if (!(key in next) && previous[key] !== undefined) changed |= fields[key]
  }
  if (changed & Field.Overflow) view.clipsToBounds = next.overflow === 'hidden'
  if ((changed & ~Field.Overflow) === 0) return

  const node = getViewLayoutNode(view)
  if (changed & Field.Width) starlight.SLSetWidth(node, next.width ?? Number.NaN)
  if (changed & Field.Height) starlight.SLSetHeight(node, next.height ?? Number.NaN)

  const flex = next.flex ?? 0
  if (changed & Field.Grow) {
    const grow = next.flexGrow ?? Math.max(0, flex)
    starlight.SLSetFlexGrow(node, grow)
  }
  if (changed & Field.Shrink) {
    const shrink = next.flexShrink ?? Math.max(0, -flex)
    starlight.SLSetFlexShrink(node, shrink)
  }
  if (changed & Field.Basis) {
    const basis = flex > 0 ? 0 : Number.NaN
    starlight.SLSetFlexBasis(node, basis)
  }
  if (changed & Field.Direction) {
    const direction = directions.get(next.flexDirection) ?? starlight.SLColumn
    starlight.SLSetFlexDirection(node, direction)
  }
  if (changed & Field.Justify) {
    const justify = justifications.get(next.justifyContent) ?? starlight.SLJustifyStart
    starlight.SLSetJustifyContent(node, justify)
  }
  if (changed & Field.Items) {
    const items = alignments.get(next.alignItems) ?? starlight.SLAlignStretch
    starlight.SLSetAlignItems(node, items)
  }
  if (changed & Field.Self) {
    const self = alignments.get(next.alignSelf) ?? starlight.SLAlignAuto
    starlight.SLSetAlignSelf(node, self)
  }
  if (changed & Field.Position) {
    const position = next.position === 'absolute' ? starlight.SLAbsolute : starlight.SLRelative
    starlight.SLSetPositionType(node, position)
  }
  applyEdges(node, next, changed)
  if (changed & Field.Border) {
    const width = next.borderWidth ?? 0
    starlight.SLSetBorder(node, starlight.SLLeft, width)
    starlight.SLSetBorder(node, starlight.SLRight, width)
    starlight.SLSetBorder(node, starlight.SLTop, width)
    starlight.SLSetBorder(node, starlight.SLBottom, width)
    view.borderWidth = next.borderWidth
  }
}

function applyEdges(node: SLNodeRef, next: LayoutStyleProps, changed: number) {
  const relativeOffsets = next.position !== 'static'
  if (changed & (Field.Left | Field.Position)) {
    const left = relativeOffsets ? next.left : undefined
    starlight.SLSetInset(node, starlight.SLLeft, left ?? Number.NaN)
  }
  if (changed & (Field.Right | Field.Position)) {
    const right = relativeOffsets ? next.right : undefined
    starlight.SLSetInset(node, starlight.SLRight, right ?? Number.NaN)
  }
  if (changed & (Field.Top | Field.Position)) {
    const top = relativeOffsets ? next.top : undefined
    starlight.SLSetInset(node, starlight.SLTop, top ?? Number.NaN)
  }
  if (changed & (Field.Bottom | Field.Position)) {
    const bottom = relativeOffsets ? next.bottom : undefined
    starlight.SLSetInset(node, starlight.SLBottom, bottom ?? Number.NaN)
  }
  if (changed & Field.MarginLeft) {
    const left = marginPoints(next.marginLeft ?? next.margin)
    starlight.SLSetMargin(node, starlight.SLLeft, left)
  }
  if (changed & Field.MarginRight) {
    const right = marginPoints(next.marginRight ?? next.margin)
    starlight.SLSetMargin(node, starlight.SLRight, right)
  }
  if (changed & Field.MarginTop) {
    const top = marginPoints(next.marginTop ?? next.margin)
    starlight.SLSetMargin(node, starlight.SLTop, top)
  }
  if (changed & Field.MarginBottom) {
    const bottom = marginPoints(next.marginBottom ?? next.margin)
    starlight.SLSetMargin(node, starlight.SLBottom, bottom)
  }
  if (changed & Field.PaddingLeft) {
    const left = next.paddingLeft ?? next.paddingHorizontal ?? next.padding ?? 0
    starlight.SLSetPadding(node, starlight.SLLeft, left)
  }
  if (changed & Field.PaddingRight) {
    const right = next.paddingRight ?? next.paddingHorizontal ?? next.padding ?? 0
    starlight.SLSetPadding(node, starlight.SLRight, right)
  }
  if (changed & Field.PaddingTop) {
    const top = next.paddingTop ?? next.paddingVertical ?? next.padding ?? 0
    starlight.SLSetPadding(node, starlight.SLTop, top)
  }
  if (changed & Field.PaddingBottom) {
    const bottom = next.paddingBottom ?? next.paddingVertical ?? next.padding ?? 0
    starlight.SLSetPadding(node, starlight.SLBottom, bottom)
  }
}
