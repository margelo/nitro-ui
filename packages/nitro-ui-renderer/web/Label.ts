import { cssColor, layout } from 'nitro-ui-web'
import type { EllipsizeMode, FontWeight, Label, TextAlignment } from '../src/specs/Label.nitro'
import type { View } from '../src/specs/View.nitro'
import { systemFontFamily } from './dom'
import { fontFamily } from './fonts'
import { applyTextStyle, lineHeightOf, measureText, type TextStyle } from './text'
import { WebView } from './View'

const fontWeights = { regular: 400, medium: 500, semibold: 600, bold: 700 } as const
const textAlignments = { start: 'start', center: 'center', end: 'end', justify: 'justify' } as const

export class WebLabel extends WebView implements Label {
  readonly #text = document.createElement('div')
  #content: string | undefined
  #style: TextStyle = { font: `400 17px ${systemFontFamily}`, lines: 0, ellipsis: true }

  color = 0x000000ff
  fontSize = 17
  fontWeight: FontWeight = 'regular'
  font?: string
  lineHeight?: number
  textAlign?: TextAlignment
  numberOfLines = 0
  ellipsizeMode: EllipsizeMode = 'tail'

  constructor() {
    super({ measured: true })
    this.#text.className = 'nitro-text'
    applyTextStyle(this.#text, this.#style)
    this.#text.style.color = cssColor(this.color)
    this.element.append(this.#text)
  }

  protected override acceptChild(_child: View): never {
    throw new Error('WebLabel does not support children!')
  }

  get text() {
    return this.#content
  }

  set text(value: string | undefined) {
    if (value === this.#content) return
    this.#content = value
    this.#text.textContent = value ?? ''
    layout.markDirty(this.layoutNode)
  }

  override setFrame(frame: { x: number; y: number; width: number; height: number }) {
    const insets = layout.insets(this.layoutNode)
    this.element.style.padding = `${insets.top}px ${insets.right}px ${insets.bottom}px ${insets.left}px`
    super.setFrame(frame)
  }

  measure(width: number, widthMode: number, height: number, heightMode: number) {
    return measureText(this.#content ?? '', this.#style, width, widthMode, height, heightMode)
  }

  override afterUpdate() {
    if (Number.isFinite(this.fontSize) === false || this.fontSize <= 0) throw new Error('fontSize must be a positive, finite number.')
    if (Number.isInteger(this.numberOfLines) === false || this.numberOfLines < 0) throw new Error('numberOfLines must be a nonnegative integer.')
    if (Number.isInteger(this.color) === false || this.color < 0 || this.color > 0xffffffff) {
      throw new Error('Text color must be an integer in 0xRRGGBBAA format.')
    }
    const lineHeight = this.lineHeight
    if (lineHeight !== undefined && (Number.isFinite(lineHeight) === false || lineHeight <= 0)) {
      throw new Error('lineHeight must be a positive, finite number.')
    }
    let font: string
    if (this.font !== undefined) {
      const family = fontFamily(this.font, () => layout.markDirty(this.layoutNode))
      font = `${this.fontSize}px ${family}, ${systemFontFamily}`
    } else {
      font = `${fontWeights[this.fontWeight]} ${this.fontSize}px ${systemFontFamily}`
    }
    const style: TextStyle = {
      font: font,
      lineHeight: lineHeight,
      textAlign: this.textAlign === undefined ? undefined : textAlignments[this.textAlign],
      lines: this.numberOfLines,
      ellipsis: this.ellipsizeMode === 'tail',
    }
    this.#text.style.color = cssColor(this.color)
    if (sameStyle(style, this.#style)) return
    this.#style = style
    const clipHeight = style.lines > 0 && style.ellipsis === false ? lineHeightOf(style) : undefined
    applyTextStyle(this.#text, style, clipHeight)
    layout.markDirty(this.layoutNode)
  }
}

function sameStyle(first: TextStyle, second: TextStyle) {
  return first.font === second.font && first.lineHeight === second.lineHeight && first.textAlign === second.textAlign &&
    first.lines === second.lines && first.ellipsis === second.ellipsis
}
