import type { CSSProperties } from 'react'
import { processColor, type ColorValue } from '../ColorValue'
import type { Corner } from '../specs/Corner'
import type { BoxShadowOptions, LinearGradientOptions } from '../specs/ContainerView.nitro'
import type { DropShadowOptions } from '../specs/Image/ImageView.nitro'
import type { EllipsizeMode, FontWeight, TextAlignment } from '../specs/Label.nitro'
import type { CornerCurve } from '../specs/View.nitro'
import type { ImageFilterStyle } from '../types/ComponentProps'
import type { LayoutLength, LayoutStyleProps } from '../types/LayoutStyleProps'
import type { BoxShadow, LinearGradientBackground, StyleProps } from '../types/ViewProps'

/** CSS declarations React applies through the `style` prop, including properties newer than React's types. */
export type CSS = CSSProperties & {
  cornerShape?: string
  '--rn-ellipsize'?: EllipsizeMode
  '--rn-text-overflow'?: string
  '--rn-text-display'?: string
  '--rn-text-clamp'?: string
  '--rn-text-max-height'?: string
  '--rn-image-size'?: string
  '--rn-tint'?: string
  '--rn-max-height'?: string
}

const allCorners: readonly Corner[] = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight']

export function colorToCss(color: number): string {
  const hex = (color >>> 0).toString(16).padStart(8, '0')
  return hex.endsWith('ff') ? `#${hex.slice(0, 6)}` : `#${hex}`
}

const colorCache = new Map<ColorValue, string>()

/** Converts a {@linkcode ColorValue} to CSS, throwing for invalid colors like native views do. */
export function cssColor(value: ColorValue): string {
  const cached = colorCache.get(value)
  if (cached !== undefined) return cached
  const css = colorToCss(processColor(value))
  if (colorCache.size > 1024) colorCache.clear()
  colorCache.set(value, css)
  return css
}

export function validateColor(color: number | undefined): void {
  if (color === undefined) return
  if (Number.isInteger(color) === false || color < 0 || color > 0xffffffff) {
    throw new RangeError(`Invalid color ${color}. Expected an integer between 0 and 0xffffffff.`)
  }
}

/** Validates a percentage like native layout, which rejects strings that are not a finite number followed by `%`. */
function layoutPercent(value: `${number}%`): string {
  const numeric = value.slice(0, -1)
  if (value.endsWith('%') === false || numeric.trim() === '' || Number.isFinite(Number(numeric)) === false) {
    throw new TypeError(`Invalid layout percentage: ${value}`)
  }
  // Native parses the number, so forms like `1e1%` work; CSS only accepts the plain form.
  return `${Number(numeric)}%`
}

function length(value: LayoutLength): number | string {
  return typeof value === 'number' ? value : layoutPercent(value)
}

function edge(value: LayoutLength | 'auto' | undefined): string {
  if (value === undefined) return '0px'
  if (value === 'auto') return 'auto'
  return typeof value === 'number' ? `${value}px` : layoutPercent(value)
}

function gapLength(axisGap: LayoutLength | undefined, gap: LayoutLength | undefined): number | string {
  if (axisGap !== undefined && (typeof axisGap !== 'number' || Number.isNaN(axisGap) === false)) return length(axisGap)
  return gap === undefined ? 0 : length(gap)
}

/** Writes the CSS equivalent of native layout props, following the native defaults and shorthand precedence. */
export function writeLayoutCss(layout: LayoutStyleProps, css: CSS): void {
  if (layout.width !== undefined) css.width = length(layout.width)
  if (layout.height !== undefined) css.height = length(layout.height)
  if (layout.minWidth !== undefined) css.minWidth = length(layout.minWidth)
  if (layout.maxWidth !== undefined) css.maxWidth = length(layout.maxWidth)
  if (layout.minHeight !== undefined) css.minHeight = length(layout.minHeight)
  if (layout.maxHeight !== undefined) css.maxHeight = length(layout.maxHeight)
  if (layout.aspectRatio !== undefined) css.aspectRatio = layout.aspectRatio
  if (layout.flex !== undefined || layout.flexGrow !== undefined || layout.flexShrink !== undefined) {
    const flex = layout.flex ?? 0
    css.flexGrow = layout.flexGrow ?? Math.max(0, flex)
    css.flexShrink = layout.flexShrink ?? Math.max(0, -flex)
    css.flexBasis = flex > 0 ? 0 : 'auto'
  }
  if (layout.flexDirection !== undefined) css.flexDirection = layout.flexDirection
  if (layout.flexWrap !== undefined) css.flexWrap = layout.flexWrap
  if (layout.justifyContent !== undefined) css.justifyContent = layout.justifyContent
  if (layout.alignItems !== undefined) css.alignItems = layout.alignItems
  if (layout.alignSelf !== undefined) css.alignSelf = layout.alignSelf
  if (layout.gap !== undefined || layout.rowGap !== undefined) css.rowGap = gapLength(layout.rowGap, layout.gap)
  if (layout.gap !== undefined || layout.columnGap !== undefined) css.columnGap = gapLength(layout.columnGap, layout.gap)
  if (layout.position !== undefined) css.position = layout.position
  if (layout.position !== 'static') {
    if (layout.top !== undefined) css.top = length(layout.top)
    if (layout.right !== undefined) css.right = length(layout.right)
    if (layout.bottom !== undefined) css.bottom = length(layout.bottom)
    if (layout.left !== undefined) css.left = length(layout.left)
  }
  if (layout.margin !== undefined || layout.marginHorizontal !== undefined || layout.marginVertical !== undefined ||
      layout.marginTop !== undefined || layout.marginRight !== undefined || layout.marginBottom !== undefined || layout.marginLeft !== undefined) {
    const top = edge(layout.marginTop ?? layout.marginVertical ?? layout.margin)
    const right = edge(layout.marginRight ?? layout.marginHorizontal ?? layout.margin)
    const bottom = edge(layout.marginBottom ?? layout.marginVertical ?? layout.margin)
    const left = edge(layout.marginLeft ?? layout.marginHorizontal ?? layout.margin)
    css.margin = `${top} ${right} ${bottom} ${left}`
  }
  if (layout.padding !== undefined || layout.paddingHorizontal !== undefined || layout.paddingVertical !== undefined ||
      layout.paddingTop !== undefined || layout.paddingRight !== undefined || layout.paddingBottom !== undefined || layout.paddingLeft !== undefined) {
    const top = edge(layout.paddingTop ?? layout.paddingVertical ?? layout.padding)
    const right = edge(layout.paddingRight ?? layout.paddingHorizontal ?? layout.padding)
    const bottom = edge(layout.paddingBottom ?? layout.paddingVertical ?? layout.padding)
    const left = edge(layout.paddingLeft ?? layout.paddingHorizontal ?? layout.padding)
    css.padding = `${top} ${right} ${bottom} ${left}`
  }
  if (layout.overflow === 'hidden') css.overflow = 'clip'
  if (layout.borderWidth !== undefined) css.borderWidth = layout.borderWidth
}

export function borderRadiusCss(radius: number, corners: readonly Corner[] | undefined): string | number {
  if (corners === undefined) return radius
  const value = (corner: Corner) => corners.includes(corner) ? `${radius}px` : '0px'
  return `${value('topLeft')} ${value('topRight')} ${value('bottomRight')} ${value('bottomLeft')}`
}

export function cornerShapeCss(curve: CornerCurve): string {
  return curve === 'continuous' ? 'superellipse(1.4)' : 'round'
}

// Native views throw for non-finite transforms; CSS would silently keep the previous value instead.
export function translateCss(x: number, y: number, z: number): string {
  if ([x, y, z].every(Number.isFinite) === false) throw new RangeError(`Invalid translation (${x}, ${y}, ${z}): expected finite numbers.`)
  return z === 0 ? `${x}px ${y}px` : `${x}px ${y}px ${z}px`
}

export function scaleCss(x: number, y: number, z: number): string {
  if ([x, y, z].every(Number.isFinite) === false) throw new RangeError(`Invalid scale (${x}, ${y}, ${z}): expected finite numbers.`)
  return z === 1 ? `${x} ${y}` : `${x} ${y} ${z}`
}

export function rotateCss(degrees: number): string {
  if (Number.isFinite(degrees) === false) throw new RangeError(`Invalid rotation ${degrees}: expected a finite number.`)
  return `${degrees}deg`
}

export function boxShadowCss(shadows: readonly BoxShadowOptions[]): string {
  if (shadows.length === 0) return 'none'
  return shadows.map((shadow) => {
    const inset = shadow.inset ? 'inset ' : ''
    return `${inset}${shadow.offsetX}px ${shadow.offsetY}px ${shadow.blurRadius}px ${shadow.spreadDistance}px ${colorToCss(shadow.color)}`
  }).join(', ')
}

export function normalizeBoxShadow(shadow: BoxShadow): BoxShadowOptions {
  return {
    offsetX: shadow.offsetX,
    offsetY: shadow.offsetY,
    blurRadius: shadow.blurRadius ?? 0,
    spreadDistance: shadow.spreadDistance ?? 0,
    color: processColor(shadow.color),
    inset: shadow.inset ?? false,
  }
}

export function dropShadowCss(shadows: readonly DropShadowOptions[]): string {
  if (shadows.length === 0) return 'none'
  return shadows.map((shadow) => {
    return `drop-shadow(${shadow.offsetX}px ${shadow.offsetY}px ${shadow.standardDeviation * 2}px ${colorToCss(shadow.color)})`
  }).join(' ')
}

export function validateGradient(gradient: LinearGradientOptions): void {
  const { colors, locations, start, end } = gradient
  if (colors.length < 2) throw new RangeError('A linear gradient needs at least two colors.')
  for (const color of colors) validateColor(color)
  if (locations !== undefined) {
    if (locations.length !== colors.length) throw new RangeError('A linear gradient needs one location per color.')
    let previous = 0
    for (const location of locations) {
      if (Number.isFinite(location) === false || location < 0 || location > 1 || location < previous) {
        throw new RangeError('Linear gradient locations must be nondecreasing values from 0 to 1.')
      }
      previous = location
    }
  }
  for (const point of [start, end]) {
    if (point !== undefined && (Number.isFinite(point.x) === false || Number.isFinite(point.y) === false)) {
      throw new RangeError('Linear gradient endpoints must be finite.')
    }
  }
}

function stopLocations(gradient: LinearGradientOptions): number[] {
  const count = gradient.colors.length
  return gradient.locations ?? gradient.colors.map((_, index) => index / (count - 1))
}

function percent(value: number): string {
  return `${Math.round(value * 100000) / 1000}%`
}

const gradientCache = new Map<string, string>()

/**
 * Converts a gradient to a CSS image. Endpoints use the view's unit square, like Core Animation,
 * so diagonal gradients become a stretched SVG image and axis-aligned ones a CSS linear gradient.
 */
export function gradientCss(gradient: LinearGradientOptions): string {
  const key = JSON.stringify(gradient)
  const cached = gradientCache.get(key)
  if (cached !== undefined) return cached
  const start = gradient.start ?? { x: 0.5, y: 0 }
  const end = gradient.end ?? { x: 0.5, y: 1 }
  const locations = stopLocations(gradient)
  let css: string
  if (start.x === end.x && start.y !== end.y) {
    const forward = end.y > start.y
    const from = forward ? start.y : 1 - start.y
    const span = Math.abs(end.y - start.y)
    const stops = gradient.colors.map((color, index) => `${colorToCss(color)} ${percent(from + (locations[index] ?? 0) * span)}`)
    css = `linear-gradient(${forward ? 'to bottom' : 'to top'}, ${stops.join(', ')})`
  } else if (start.y === end.y && start.x !== end.x) {
    const forward = end.x > start.x
    const from = forward ? start.x : 1 - start.x
    const span = Math.abs(end.x - start.x)
    const stops = gradient.colors.map((color, index) => `${colorToCss(color)} ${percent(from + (locations[index] ?? 0) * span)}`)
    css = `linear-gradient(${forward ? 'to right' : 'to left'}, ${stops.join(', ')})`
  } else if (start.x === end.x && start.y === end.y) {
    const last = gradient.colors.at(-1) ?? 0
    css = `linear-gradient(${colorToCss(last)}, ${colorToCss(last)})`
  } else {
    const stops = gradient.colors.map((color, index) => {
      const hex = (color >>> 0).toString(16).padStart(8, '0')
      const alpha = parseInt(hex.slice(6), 16) / 255
      return `<stop offset="${locations[index] ?? 0}" stop-color="#${hex.slice(0, 6)}" stop-opacity="${alpha}"/>`
    }).join('')
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" preserveAspectRatio="none"><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${start.x}" y1="${start.y}" x2="${end.x}" y2="${end.y}">${stops}</linearGradient><rect width="1" height="1" fill="url(#g)"/></svg>`
    css = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
  }
  if (gradientCache.size > 256) gradientCache.clear()
  gradientCache.set(key, css)
  return css
}

export function backgroundGradientCss(background: LinearGradientBackground): string {
  const options: LinearGradientOptions = {
    colors: background.colors.map(processColor),
    locations: background.locations,
    start: background.start,
    end: background.end,
  }
  validateGradient(options)
  return gradientCss(options)
}

/** Writes the CSS equivalent of native style props for views, images, and text. */
export function writeStyleCss(style: StyleProps & ImageFilterStyle, css: CSS): void {
  if (style.opacity !== undefined) css.opacity = style.opacity
  const background = style.background
  if (background !== undefined) {
    if (typeof background === 'object') {
      css.backgroundImage = backgroundGradientCss(background)
      css.backgroundOrigin = 'border-box'
      css.backgroundRepeat = 'no-repeat'
    } else {
      css.backgroundColor = cssColor(background)
    }
  }
  if (style.borderColor !== undefined) css.borderColor = cssColor(style.borderColor)
  if (style.cornerRadius !== undefined && style.cornerRadius !== 0) {
    css.borderRadius = borderRadiusCss(style.cornerRadius, style.maskedCorners)
  }
  if (style.cornerCurve !== undefined) css.cornerShape = cornerShapeCss(style.cornerCurve)
  if (style.translateX !== undefined || style.translateY !== undefined || style.translateZ !== undefined) {
    css.translate = translateCss(style.translateX ?? 0, style.translateY ?? 0, style.translateZ ?? 0)
  }
  if (style.scale !== undefined || style.scaleX !== undefined || style.scaleY !== undefined || style.scaleZ !== undefined) {
    const scale = style.scale ?? 1
    css.scale = scaleCss(style.scaleX ?? scale, style.scaleY ?? scale, style.scaleZ ?? scale)
  }
  if (style.rotate !== undefined) css.rotate = rotateCss(style.rotate)
  if (style.boxShadow !== undefined) css.boxShadow = boxShadowCss(style.boxShadow.map(normalizeBoxShadow))
  if (style.filter !== undefined) {
    css.filter = dropShadowCss(style.filter.map(({ dropShadow }) => ({
      offsetX: dropShadow.offsetX,
      offsetY: dropShadow.offsetY,
      standardDeviation: dropShadow.standardDeviation ?? 0,
      color: processColor(dropShadow.color),
    })))
  }
}

const emptyCss: CSS = {}
const layoutOnly = new WeakMap<LayoutStyleProps, CSS>()
const styleOnly = new WeakMap<StyleProps & ImageFilterStyle, CSS>()
const combined = new WeakMap<LayoutStyleProps, WeakMap<StyleProps & ImageFilterStyle, CSS>>()

/** Returns cached CSS for a layout and style pair, so unchanged prop objects keep the same style object. */
export function viewCss(layout: LayoutStyleProps | undefined, style: (StyleProps & ImageFilterStyle) | undefined): CSS {
  if (layout === undefined) {
    if (style === undefined) return emptyCss
    let css = styleOnly.get(style)
    if (css === undefined) {
      css = {}
      writeStyleCss(style, css)
      styleOnly.set(style, css)
    }
    return css
  }
  if (style === undefined) {
    let css = layoutOnly.get(layout)
    if (css === undefined) {
      css = {}
      writeLayoutCss(layout, css)
      layoutOnly.set(layout, css)
    }
    return css
  }
  let byStyle = combined.get(layout)
  if (byStyle === undefined) {
    byStyle = new WeakMap()
    combined.set(layout, byStyle)
  }
  const cached = byStyle.get(style)
  if (cached !== undefined) return cached
  const css: CSS = {}
  writeLayoutCss(layout, css)
  writeStyleCss(style, css)
  byStyle.set(style, css)
  return css
}

export const fontWeights: Record<FontWeight, number> = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
}

export interface TypographyProps {
  color?: ColorValue
  fontSize?: number
  fontWeight?: FontWeight
  lineHeight?: number
  textAlign?: TextAlignment
  numberOfLines?: number
  ellipsizeMode?: EllipsizeMode
  font?: string
}

export function writeTypographyCss(text: TypographyProps, css: CSS): void {
  if (text.color !== undefined) css.color = cssColor(text.color)
  if (text.fontSize !== undefined) css.fontSize = text.fontSize
  if (text.font !== undefined) {
    css.fontFamily = JSON.stringify(text.font)
    css.fontSynthesis = 'none'
  } else if (text.fontWeight !== undefined) {
    css.fontWeight = fontWeights[text.fontWeight]
  }
  if (text.lineHeight !== undefined) css.lineHeight = `${text.lineHeight}px`
  if (text.textAlign !== undefined) css.textAlign = text.textAlign
  if (text.ellipsizeMode !== undefined) css['--rn-ellipsize'] = text.ellipsizeMode
  writeLineLimitCss(text.numberOfLines ?? 0, text.ellipsizeMode ?? 'tail', css)
}

/**
 * Line limits go through custom properties that the `.rn-text` rule reads, so they never overwrite the layout's
 * `display`, `overflow` or `max-height`, and the limit can be read back from the element.
 */
export function writeLineLimitCss(lines: number, mode: EllipsizeMode, css: CSS): void {
  if (lines <= 0) return
  css['--rn-text-overflow'] = 'hidden'
  if (mode === 'tail') {
    css['--rn-text-display'] = '-webkit-box'
    css['--rn-text-clamp'] = String(lines)
  } else {
    css['--rn-text-max-height'] = `${lines}lh`
  }
}

/** The custom properties {@linkcode writeLineLimitCss} uses. */
export const lineLimitProperties = ['--rn-text-overflow', '--rn-text-display', '--rn-text-clamp', '--rn-text-max-height'] as const

export { allCorners }

const typographyCache = new Map<string, CSS>()

/** Returns cached CSS for typography props, or undefined when none are set. */
export function typographyCss(props: TypographyProps): CSS | undefined {
  if (props.color === undefined && props.fontSize === undefined && props.fontWeight === undefined && props.font === undefined &&
      props.lineHeight === undefined && props.textAlign === undefined && props.numberOfLines === undefined && props.ellipsizeMode === undefined) return undefined
  const key = `${props.color}|${props.fontSize}|${props.fontWeight}|${props.font}|${props.lineHeight}|${props.textAlign}|${props.numberOfLines}|${props.ellipsizeMode}`
  const cached = typographyCache.get(key)
  if (cached !== undefined) return cached
  const css: CSS = {}
  writeTypographyCss(props, css)
  if (typographyCache.size > 512) typographyCache.clear()
  typographyCache.set(key, css)
  return css
}

const mergedText = new WeakMap<CSS, WeakMap<CSS, CSS>>()
const noTypography: CSS = {}

/**
 * Combines view CSS with typography CSS. The layout's `maxHeight` goes through `--rn-max-height`, so the `.rn-text`
 * rule can apply the smaller of it and a line limit, as native does.
 */
export function textCss(base: CSS, typography: CSS | undefined): CSS {
  if (typography === undefined && base.maxHeight === undefined) return base
  const key = typography ?? noTypography
  let byTypography = mergedText.get(base)
  if (byTypography === undefined) {
    byTypography = new WeakMap()
    mergedText.set(base, byTypography)
  }
  const cached = byTypography.get(key)
  if (cached !== undefined) return cached
  const { maxHeight, ...layout } = base
  const merged: CSS = { ...layout, ...typography }
  if (maxHeight !== undefined) merged['--rn-max-height'] = typeof maxHeight === 'number' ? `${maxHeight}px` : String(maxHeight)
  byTypography.set(key, merged)
  return merged
}

/** Style for an inlined `<Text>`, used by the release build's host component inlining. */
export function inlineTextCss(layout: LayoutStyleProps | undefined, style: (StyleProps & ImageFilterStyle) | undefined, typography: TypographyProps): CSS {
  return textCss(viewCss(layout, style), typographyCss(typography))
}

/** Adds the dynamic half of an inlined element's props to CSS precomputed from its static half. */
export function inlineMergeCss(base: CSS, layout: LayoutStyleProps | undefined, style: (StyleProps & ImageFilterStyle) | undefined): CSS {
  const css: CSS = { ...base }
  if (layout !== undefined) writeLayoutCss(layout, css)
  if (style !== undefined) writeStyleCss(style, css)
  return css
}
