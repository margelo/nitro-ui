import type { BoxShadowOptions, ContainerView as ContainerViewSpec, LinearGradientOptions } from '../../specs/ContainerView.nitro'
import type { EllipsizeMode, FontWeight, Label as LabelSpec, TextAlignment } from '../../specs/Label.nitro'
import type { MaskedView as MaskedViewSpec } from '../../specs/MaskedView.nitro'
import type { ContentInsetAdjustmentBehavior, ScrollView as ScrollViewSpec } from '../../specs/ScrollView.nitro'
import type { ScrollViewContent as ScrollViewContentSpec } from '../../specs/ScrollViewContent.nitro'
import { boxShadowCss, fontWeights, gradientCss, lineLimitProperties, validateColor, validateGradient, writeLineLimitCss, type CSS } from '../css'
import { WebView } from './WebView'

export class ContainerView extends WebView implements ContainerViewSpec {
  override setBackgroundColor(color?: number): void {
    this.element.style.backgroundImage = ''
    super.setBackgroundColor(color)
  }

  setBackgroundGradient(gradient: LinearGradientOptions): void {
    validateGradient(gradient)
    const style = this.element.style
    style.backgroundColor = ''
    style.backgroundImage = gradientCss(gradient)
    style.backgroundOrigin = 'border-box'
    style.backgroundRepeat = 'no-repeat'
  }

  setBoxShadows(shadows: BoxShadowOptions[]): void {
    for (const shadow of shadows) validateColor(shadow.color)
    this.element.style.boxShadow = shadows.length === 0 ? '' : boxShadowCss(shadows)
  }
}

const weightNames = new Map<string, FontWeight>(Object.entries(fontWeights).map(([name, weight]): [string, FontWeight] => {
  const fontWeight: FontWeight = name === 'medium' || name === 'semibold' || name === 'bold' ? name : 'regular'
  return [String(weight), fontWeight]
}))

export class Label extends WebView implements LabelSpec {
  override get hostClassName(): string {
    return 'rn rn-text'
  }

  get text(): string | undefined {
    const text = this.element.textContent
    return text === '' ? undefined : text
  }

  set text(value: string | undefined) {
    this.element.textContent = value ?? ''
  }

  get color(): number {
    return this.colorValue('color') ?? 0x000000ff
  }

  set color(value: number) {
    this.writeColor('color', value)
  }

  get fontSize(): number {
    const size = parseFloat(this.element.style.fontSize)
    return Number.isFinite(size) ? size : 17
  }

  set fontSize(value: number) {
    this.element.style.fontSize = `${value}px`
  }

  get fontWeight(): FontWeight {
    return weightNames.get(this.element.style.fontWeight) ?? 'regular'
  }

  set fontWeight(value: FontWeight) {
    this.element.style.fontWeight = String(fontWeights[value])
  }

  get font(): string | undefined {
    const family = this.element.style.fontFamily
    if (family === '') return undefined
    return family.replace(/^"(.*)"$/, '$1')
  }

  set font(value: string | undefined) {
    const style = this.element.style
    style.fontFamily = value === undefined ? '' : JSON.stringify(value)
    style.setProperty('font-synthesis', value === undefined ? '' : 'none')
  }

  get lineHeight(): number | undefined {
    const value = parseFloat(this.element.style.lineHeight)
    return Number.isFinite(value) ? value : undefined
  }

  set lineHeight(value: number | undefined) {
    this.element.style.lineHeight = value === undefined ? '' : `${value}px`
  }

  get textAlign(): TextAlignment | undefined {
    const value = this.element.style.textAlign
    return value === 'start' || value === 'center' || value === 'end' ? value : undefined
  }

  set textAlign(value: TextAlignment | undefined) {
    this.element.style.textAlign = value ?? ''
  }

  get numberOfLines(): number {
    const style = this.element.style
    const clamp = parseInt(style.getPropertyValue('--rn-text-clamp'), 10)
    if (Number.isFinite(clamp)) return clamp
    const clipped = parseFloat(style.getPropertyValue('--rn-text-max-height'))
    return Number.isFinite(clipped) ? clipped : 0
  }

  set numberOfLines(value: number) {
    this.#applyLines(value, this.ellipsizeMode)
  }

  get ellipsizeMode(): EllipsizeMode {
    return this.element.style.getPropertyValue('--rn-ellipsize').trim() === 'clip' ? 'clip' : 'tail'
  }

  set ellipsizeMode(value: EllipsizeMode) {
    const lines = this.numberOfLines
    this.element.style.setProperty('--rn-ellipsize', value)
    this.#applyLines(lines, value)
  }

  override get isUserInteractionEnabled(): boolean {
    const element = this.element
    const value = element.style.pointerEvents
    if (value === 'none') return false
    return value === 'inherit' || element.classList.contains('rn-gesture')
  }

  override set isUserInteractionEnabled(value: boolean) {
    this.element.style.pointerEvents = value ? 'inherit' : 'none'
    this.interactionChanged(value)
  }

  #applyLines(lines: number, mode: EllipsizeMode): void {
    const css: CSS = {}
    writeLineLimitCss(lines, mode, css)
    const style = this.element.style
    for (const property of lineLimitProperties) style.setProperty(property, css[property] ?? '')
  }
}

export class ScrollView extends WebView implements ScrollViewSpec {
  /** Browsers add no safe-area insets to scrolling content, so every behavior lays out like `never`. */
  contentInsetAdjustmentBehavior: ContentInsetAdjustmentBehavior = 'automatic'

  override get hostClassName(): string {
    return 'rn rn-scroll'
  }

  get showsVerticalScrollIndicator(): boolean {
    return this.element.classList.contains('rn-hide-scrollbar-y') === false
  }

  set showsVerticalScrollIndicator(value: boolean) {
    this.element.classList.toggle('rn-hide-scrollbar-y', value === false)
  }

  get showsHorizontalScrollIndicator(): boolean {
    return this.element.classList.contains('rn-hide-scrollbar-x') === false
  }

  set showsHorizontalScrollIndicator(value: boolean) {
    this.element.classList.toggle('rn-hide-scrollbar-x', value === false)
  }
}

export class ScrollViewContent extends WebView implements ScrollViewContentSpec {
  override get hostClassName(): string {
    return 'rn rn-scroll-content'
  }
}

export class MaskedView extends WebView implements MaskedViewSpec {}
