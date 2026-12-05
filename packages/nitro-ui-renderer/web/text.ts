import { MeasureMode } from 'nitro-ui-web'
import { ceilToPixel, installStyles } from './dom'

/** The text styles shared by a view and the offscreen element that measures it. */
export interface TextStyle {
  font: string
  lineHeight?: number
  textAlign?: string
  /** Positive to clamp to that many lines. */
  lines: number
  ellipsis: boolean
}

let measurer: HTMLElement | undefined

function measuringElement(): HTMLElement {
  if (measurer !== undefined) return measurer
  installStyles()
  const element = document.createElement('div')
  element.className = 'nitro-text'
  element.setAttribute('aria-hidden', 'true')
  element.style.cssText = 'position:absolute;left:-100000px;top:0;visibility:hidden;pointer-events:none;contain:layout style;'
  document.body.append(element)
  measurer = element
  return element
}

/** Applies a text style to an element with the `nitro-text` class. */
export function applyTextStyle(element: HTMLElement, style: TextStyle, lineHeightForClip?: number): void {
  const css = element.style
  css.font = style.font
  css.lineHeight = style.lineHeight === undefined ? 'normal' : `${style.lineHeight}px`
  css.textAlign = style.textAlign ?? ''
  css.removeProperty('display')
  css.removeProperty('-webkit-box-orient')
  css.removeProperty('-webkit-line-clamp')
  css.removeProperty('max-height')
  css.removeProperty('overflow')
  if (style.lines <= 0) return
  if (style.ellipsis) {
    css.display = '-webkit-box'
    css.setProperty('-webkit-box-orient', 'vertical')
    css.setProperty('-webkit-line-clamp', String(style.lines))
    css.overflow = 'hidden'
    return
  }
  if (lineHeightForClip !== undefined) {
    css.maxHeight = `${lineHeightForClip * style.lines}px`
    css.overflow = 'hidden'
  }
}

/** The height of one line in the style's font. */
export function lineHeightOf(style: TextStyle): number {
  if (style.lineHeight !== undefined) return style.lineHeight
  const element = measuringElement()
  applyTextStyle(element, { font: style.font, lines: 0, ellipsis: false })
  element.style.width = 'max-content'
  element.textContent = 'X'
  return element.getBoundingClientRect().height
}

/** Measures text for a layout measure callback, excluding padding and border. */
export function measureText(
  text: string,
  style: TextStyle,
  width: number,
  widthMode: number,
  height: number,
  heightMode: number,
): { width: number; height: number } {
  const element = measuringElement()
  const clipLineHeight = style.lines > 0 && style.ellipsis === false ? lineHeightOf(style) : undefined
  applyTextStyle(element, style, clipLineHeight)
  element.style.width = widthMode === MeasureMode.Undefined ? 'max-content' : `${Math.max(0, width)}px`
  element.textContent = text
  // UILabel measures empty text as zero by zero.
  if (text === '') return { width: widthMode === MeasureMode.Exactly ? width : 0, height: heightMode === MeasureMode.Exactly ? height : 0 }
  const rect = element.getBoundingClientRect()
  let measuredWidth: number
  if (widthMode === MeasureMode.Undefined) {
    measuredWidth = ceilToPixel(rect.width)
  } else if (widthMode === MeasureMode.Exactly) {
    measuredWidth = width
  } else {
    measuredWidth = Math.min(ceilToPixel(widestLine(element, rect.width)), width)
  }
  let measuredHeight = ceilToPixel(rect.height)
  if (heightMode === MeasureMode.Exactly) {
    measuredHeight = height
  } else if (heightMode === MeasureMode.AtMost) {
    measuredHeight = Math.min(measuredHeight, height)
  }
  return { width: measuredWidth, height: measuredHeight }
}

/** The widest line of the wrapped text, so a label that wraps doesn't keep the full available width. */
function widestLine(element: HTMLElement, limit: number): number {
  const range = document.createRange()
  range.selectNodeContents(element)
  let widest = 0
  for (const rect of range.getClientRects()) widest = Math.max(widest, rect.width)
  return Math.min(widest, limit)
}
