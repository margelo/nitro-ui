import type { NLAlignment, NLFlexDirection, NLFlexWrap, NLJustification, NLNodeRef } from 'react-nitro-layout'
import type { View } from './specs/View.nitro'
import type { LayoutStyleProps } from './types/LayoutStyleProps'
import { getViewLayoutNode } from './getViewLayoutNode'

const directions = new Map<LayoutStyleProps['flexDirection'], NLFlexDirection>([
  ['row', nitroLayout.NLRow],
  ['row-reverse', nitroLayout.NLRowReverse],
  ['column', nitroLayout.NLColumn],
  ['column-reverse', nitroLayout.NLColumnReverse],
])
const wraps = new Map<LayoutStyleProps['flexWrap'], NLFlexWrap>([
  ['nowrap', nitroLayout.NLNoWrap],
  ['wrap', nitroLayout.NLWrap],
  ['wrap-reverse', nitroLayout.NLWrapReverse],
])
const alignments = new Map<LayoutStyleProps['alignSelf'], NLAlignment>([
  ['auto', nitroLayout.NLAlignAuto],
  ['stretch', nitroLayout.NLAlignStretch],
  ['flex-start', nitroLayout.NLAlignStart],
  ['flex-end', nitroLayout.NLAlignEnd],
  ['center', nitroLayout.NLAlignCenter],
  ['baseline', nitroLayout.NLAlignBaseline],
])
const justifications = new Map<LayoutStyleProps['justifyContent'], NLJustification>([
  ['flex-start', nitroLayout.NLJustifyStart],
  ['center', nitroLayout.NLJustifyCenter],
  ['flex-end', nitroLayout.NLJustifyEnd],
  ['space-between', nitroLayout.NLJustifySpaceBetween],
  ['space-around', nitroLayout.NLJustifySpaceAround],
  ['space-evenly', nitroLayout.NLJustifySpaceEvenly],
])

const positions = {
  absolute: nitroLayout.NLAbsolute,
  relative: nitroLayout.NLRelative,
  static: nitroLayout.NLStatic,
}
const overflows = {
  visible: nitroLayout.NLOverflowVisible,
  hidden: nitroLayout.NLOverflowHidden,
  scroll: nitroLayout.NLOverflowScroll,
}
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
  Wrap = 1 << 24,
  RowGap = 1 << 25,
  ColumnGap = 1 << 26,
  MinWidth = 1 << 27,
  MaxWidth = 1 << 28,
  MinHeight = 1 << 29,
  MaxHeight = 1 << 30,
  AspectRatio = 1 << 31,
}
const fields: Record<keyof LayoutStyleProps, number> = {
  width: Field.Width,
  height: Field.Height,
  aspectRatio: Field.AspectRatio,
  minWidth: Field.MinWidth,
  maxWidth: Field.MaxWidth,
  minHeight: Field.MinHeight,
  maxHeight: Field.MaxHeight,
  flex: Field.Grow | Field.Shrink | Field.Basis,
  flexGrow: Field.Grow,
  flexShrink: Field.Shrink,
  flexDirection: Field.Direction,
  flexWrap: Field.Wrap,
  gap: Field.RowGap | Field.ColumnGap,
  rowGap: Field.RowGap,
  columnGap: Field.ColumnGap,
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
  marginHorizontal: Field.MarginLeft | Field.MarginRight,
  marginVertical: Field.MarginTop | Field.MarginBottom,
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

function gapPoints(axisGap: number | undefined, gap: number | undefined): number {
  if (axisGap != null && !Number.isNaN(axisGap)) return axisGap
  return gap ?? 0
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
  if (changed === 0) return

  const node = getViewLayoutNode(view)
  if (changed & Field.Overflow) {
    const overflow = next.overflow ?? 'visible'
    nitroLayout.NLSetOverflow(node, overflows[overflow])
    view.clipsToBounds = overflow !== 'visible'
  }
  if (changed & Field.Width) nitroLayout.NLSetWidth(node, next.width ?? Number.NaN)
  if (changed & Field.Height) nitroLayout.NLSetHeight(node, next.height ?? Number.NaN)
  if (changed & Field.AspectRatio) nitroLayout.NLSetAspectRatio(node, next.aspectRatio ?? Number.NaN)
  if (changed & Field.MinWidth) nitroLayout.NLSetMinWidth(node, next.minWidth ?? Number.NaN)
  if (changed & Field.MaxWidth) {
    const maxWidth = next.maxWidth
    if (typeof maxWidth === 'string') {
      const value = maxWidth.slice(0, -1)
      const percent = Number(value)
      if (!maxWidth.endsWith('%') || value.trim() === '' || !Number.isFinite(percent)) {
        throw new TypeError(`Invalid maxWidth percentage: ${maxWidth}`)
      }
      nitroLayout.NLSetMaxWidthPercent(node, percent)
    } else {
      nitroLayout.NLSetMaxWidth(node, maxWidth ?? Number.NaN)
    }
  }
  if (changed & Field.MinHeight) nitroLayout.NLSetMinHeight(node, next.minHeight ?? Number.NaN)
  if (changed & Field.MaxHeight) nitroLayout.NLSetMaxHeight(node, next.maxHeight ?? Number.NaN)

  const flex = next.flex ?? 0
  if (changed & Field.Grow) {
    const grow = next.flexGrow ?? Math.max(0, flex)
    nitroLayout.NLSetFlexGrow(node, grow)
  }
  if (changed & Field.Shrink) {
    const shrink = next.flexShrink ?? Math.max(0, -flex)
    nitroLayout.NLSetFlexShrink(node, shrink)
  }
  if (changed & Field.Basis) {
    const basis = flex > 0 ? 0 : Number.NaN
    nitroLayout.NLSetFlexBasis(node, basis)
  }
  if (changed & Field.Direction) {
    const direction = directions.get(next.flexDirection) ?? nitroLayout.NLColumn
    nitroLayout.NLSetFlexDirection(node, direction)
  }
  if (changed & Field.Wrap) {
    const wrap = wraps.get(next.flexWrap) ?? nitroLayout.NLNoWrap
    nitroLayout.NLSetFlexWrap(node, wrap)
  }
  if (changed & Field.RowGap) {
    const rowGap = gapPoints(next.rowGap, next.gap)
    nitroLayout.NLSetRowGap(node, rowGap)
  }
  if (changed & Field.ColumnGap) {
    const columnGap = gapPoints(next.columnGap, next.gap)
    nitroLayout.NLSetColumnGap(node, columnGap)
  }
  if (changed & Field.Justify) {
    const justify = justifications.get(next.justifyContent) ?? nitroLayout.NLJustifyStart
    nitroLayout.NLSetJustifyContent(node, justify)
  }
  if (changed & Field.Items) {
    const items = alignments.get(next.alignItems) ?? nitroLayout.NLAlignStretch
    nitroLayout.NLSetAlignItems(node, items)
  }
  if (changed & Field.Self) {
    const self = alignments.get(next.alignSelf) ?? nitroLayout.NLAlignAuto
    nitroLayout.NLSetAlignSelf(node, self)
  }
  if (changed & Field.Position) {
    const position = next.position ?? 'relative'
    nitroLayout.NLSetPositionType(node, positions[position])
  }
  applyEdges(node, next, changed)
  if (changed & Field.Border) {
    const width = next.borderWidth ?? 0
    nitroLayout.NLSetBorder(node, nitroLayout.NLLeft, width)
    nitroLayout.NLSetBorder(node, nitroLayout.NLRight, width)
    nitroLayout.NLSetBorder(node, nitroLayout.NLTop, width)
    nitroLayout.NLSetBorder(node, nitroLayout.NLBottom, width)
    view.borderWidth = next.borderWidth
  }
}

function applyEdges(node: NLNodeRef, next: LayoutStyleProps, changed: number) {
  const relativeOffsets = next.position !== 'static'
  if (changed & (Field.Left | Field.Position)) {
    const left = relativeOffsets ? next.left : undefined
    nitroLayout.NLSetInset(node, nitroLayout.NLLeft, left ?? Number.NaN)
  }
  if (changed & (Field.Right | Field.Position)) {
    const right = relativeOffsets ? next.right : undefined
    nitroLayout.NLSetInset(node, nitroLayout.NLRight, right ?? Number.NaN)
  }
  if (changed & (Field.Top | Field.Position)) {
    const top = relativeOffsets ? next.top : undefined
    nitroLayout.NLSetInset(node, nitroLayout.NLTop, top ?? Number.NaN)
  }
  if (changed & (Field.Bottom | Field.Position)) {
    const bottom = relativeOffsets ? next.bottom : undefined
    nitroLayout.NLSetInset(node, nitroLayout.NLBottom, bottom ?? Number.NaN)
  }
  if (changed & Field.MarginLeft) {
    const left = marginPoints(next.marginLeft ?? next.marginHorizontal ?? next.margin)
    nitroLayout.NLSetMargin(node, nitroLayout.NLLeft, left)
  }
  if (changed & Field.MarginRight) {
    const right = marginPoints(next.marginRight ?? next.marginHorizontal ?? next.margin)
    nitroLayout.NLSetMargin(node, nitroLayout.NLRight, right)
  }
  if (changed & Field.MarginTop) {
    const top = marginPoints(next.marginTop ?? next.marginVertical ?? next.margin)
    nitroLayout.NLSetMargin(node, nitroLayout.NLTop, top)
  }
  if (changed & Field.MarginBottom) {
    const bottom = marginPoints(next.marginBottom ?? next.marginVertical ?? next.margin)
    nitroLayout.NLSetMargin(node, nitroLayout.NLBottom, bottom)
  }
  if (changed & Field.PaddingLeft) {
    const left = next.paddingLeft ?? next.paddingHorizontal ?? next.padding ?? 0
    nitroLayout.NLSetPadding(node, nitroLayout.NLLeft, left)
  }
  if (changed & Field.PaddingRight) {
    const right = next.paddingRight ?? next.paddingHorizontal ?? next.padding ?? 0
    nitroLayout.NLSetPadding(node, nitroLayout.NLRight, right)
  }
  if (changed & Field.PaddingTop) {
    const top = next.paddingTop ?? next.paddingVertical ?? next.padding ?? 0
    nitroLayout.NLSetPadding(node, nitroLayout.NLTop, top)
  }
  if (changed & Field.PaddingBottom) {
    const bottom = next.paddingBottom ?? next.paddingVertical ?? next.padding ?? 0
    nitroLayout.NLSetPadding(node, nitroLayout.NLBottom, bottom)
  }
}
