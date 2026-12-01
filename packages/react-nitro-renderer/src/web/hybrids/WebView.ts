import { WebHybridObject } from 'react-nitro-core/web'
import { normalizeColor } from '../../normalizeColor'
import type { AnimationCurve } from '../../specs/Animations/AnimationCurve'
import type { Animator } from '../../specs/Animations/Animator.nitro'
import type { Corner } from '../../specs/Corner'
import type { EdgeInsets } from '../../specs/EdgeInsets'
import type { Frame } from '../../specs/Frame'
import type { GestureRecognizer } from '../../specs/Gestures/GestureRecognizer.nitro'
import type { CornerCurve, Point3D, View as ViewSpec } from '../../specs/View.nitro'
import { curveEasing, springEasing, WebAnimator } from '../animation/Animator'
import { allCorners, borderRadiusCss, colorToCss, cornerShapeCss, rotateCss, scaleCss, translateCss, validateColor } from '../css'
import { installGestureListeners } from '../gestures/arena'
import { WebGestureRecognizer } from '../gestures/GestureRecognizer'
import { elementSafeAreaInsets } from '../safeArea'
import { registerElement, viewForElement } from './registry'

type ColorProperty = 'backgroundColor' | 'borderColor' | 'color'

function parseNumbers(value: string, fallback: number): number[] {
  if (value === '' || value === 'none') return []
  return value.trim().split(/\s+/).map((part) => {
    const number = parseFloat(part)
    return Number.isFinite(number) ? number : fallback
  })
}

/** A DOM-backed implementation of the native {@linkcode ViewSpec}. Refs to rendered components resolve to these. */
export class WebView extends WebHybridObject implements ViewSpec {
  #element: HTMLElement | undefined
  #gestures: WebGestureRecognizer[] = []
  #maskedCorners: Corner[] = [...allCorners]
  #colors = new Map<ColorProperty, { css: string; value: number }>()
  #addedTabIndex = false
  #addedRole = false

  constructor(element?: HTMLElement) {
    super()
    if (element !== undefined) this.adopt(element)
  }

  /** The element tag a component renders for this view. */
  get hostTagName(): string {
    return 'div'
  }

  /** The class names a component renders for this view. */
  get hostClassName(): string {
    return 'rn'
  }

  /** Creates the element for a view constructed outside React, such as with `Application.createView()`. */
  protected createElement(): HTMLElement {
    const element = document.createElement(this.hostTagName)
    element.className = this.hostClassName
    return element
  }

  get element(): HTMLElement {
    const existing = this.#element
    if (existing !== undefined) return existing
    const element = this.createElement()
    this.#element = element
    registerElement(element, this)
    this.didAdopt()
    return element
  }

  /** Binds this view to an element React rendered, carrying over state set before mounting. */
  adopt(element: HTMLElement): void {
    const previous = this.#element
    if (previous === element) return
    this.#element = element
    registerElement(element, this)
    if (previous !== undefined) this.transferState(previous, element)
    this.didAdopt()
  }

  protected transferState(previous: HTMLElement, element: HTMLElement): void {
    const inherited = previous.getAttribute('style')
    if (inherited !== null && inherited !== '') element.style.cssText = `${inherited};${element.style.cssText}`
    while (previous.firstChild !== null) element.append(previous.firstChild)
  }

  protected didAdopt(): void {
    if (this.#gestures.length > 0) this.#updateGestureAttributes()
  }

  get gestureRecognizerList(): readonly WebGestureRecognizer[] {
    return this.#gestures
  }

  get parent(): ViewSpec | undefined {
    let node = this.#element?.parentElement ?? null
    while (node !== null) {
      const view = viewForElement(node)
      if (view !== undefined) return view
      if (node.classList.contains('rn')) return new WebView(node)
      node = node.parentElement
    }
    return undefined
  }

  get safeAreaInsets(): EdgeInsets {
    return elementSafeAreaInsets(this.element)
  }

  get layoutNodePtr(): number {
    return 0
  }

  get clipsToBounds(): boolean {
    const overflow = this.element.style.overflow
    return overflow === 'clip' || overflow === 'hidden'
  }

  set clipsToBounds(value: boolean) {
    this.element.style.overflow = value ? 'clip' : ''
  }

  protected colorValue(property: ColorProperty): number | undefined {
    const css = this.element.style[property]
    if (css === '') return undefined
    const cached = this.#colors.get(property)
    if (cached !== undefined && cached.css === css) return cached.value
    const parsed = normalizeColor(css)
    return parsed === null ? undefined : parsed
  }

  protected writeColor(property: ColorProperty, color: number | undefined): void {
    validateColor(color)
    const style = this.element.style
    if (color === undefined) {
      style[property] = ''
      this.#colors.delete(property)
      return
    }
    style[property] = colorToCss(color)
    this.#colors.set(property, { css: style[property], value: color >>> 0 })
  }

  get backgroundColor(): number | undefined {
    return this.colorValue('backgroundColor')
  }

  setBackgroundColor(color?: number): void {
    this.writeColor('backgroundColor', color)
  }

  get opacity(): number {
    const value = parseFloat(this.element.style.opacity)
    return Number.isFinite(value) ? value : 1
  }

  set opacity(value: number) {
    this.element.style.opacity = value === 1 ? '' : String(value)
  }

  setHidden(hidden: boolean): void {
    this.element.style.visibility = hidden ? 'hidden' : ''
  }

  get borderWidth(): number | undefined {
    const value = this.element.style.borderWidth
    if (value === '') return undefined
    return parseFloat(value) || 0
  }

  set borderWidth(value: number | undefined) {
    this.element.style.borderWidth = value === undefined ? '' : `${value}px`
  }

  get borderColor(): number | undefined {
    return this.colorValue('borderColor')
  }

  setBorderColor(color?: number): void {
    this.writeColor('borderColor', color)
  }

  get cornerRadius(): number {
    const style = this.element.style
    return Math.max(
      parseFloat(style.borderTopLeftRadius) || 0,
      parseFloat(style.borderTopRightRadius) || 0,
      parseFloat(style.borderBottomRightRadius) || 0,
      parseFloat(style.borderBottomLeftRadius) || 0,
    )
  }

  set cornerRadius(value: number) {
    this.#writeCorners(value, this.maskedCorners)
  }

  get maskedCorners(): Corner[] {
    const style = this.element.style
    const radii: [Corner, string][] = [
      ['topLeft', style.borderTopLeftRadius],
      ['topRight', style.borderTopRightRadius],
      ['bottomLeft', style.borderBottomLeftRadius],
      ['bottomRight', style.borderBottomRightRadius],
    ]
    const rounded = radii.filter(([, radius]) => (parseFloat(radius) || 0) > 0).map(([corner]) => corner)
    return rounded.length > 0 ? rounded : [...this.#maskedCorners]
  }

  set maskedCorners(corners: Corner[]) {
    const radius = this.cornerRadius
    this.#maskedCorners = [...corners]
    this.#writeCorners(radius, corners)
  }

  #writeCorners(radius: number, corners: readonly Corner[]): void {
    const value = borderRadiusCss(radius, corners)
    this.element.style.borderRadius = radius === 0 ? '' : typeof value === 'number' ? `${value}px` : value
  }

  get cornerCurve(): CornerCurve {
    return this.element.style.getPropertyValue('corner-shape').startsWith('superellipse') ? 'continuous' : 'circular'
  }

  set cornerCurve(value: CornerCurve) {
    this.element.style.setProperty('corner-shape', cornerShapeCss(value))
  }

  setTranslation(x: number, y: number, z: number): void {
    this.element.style.translate = x === 0 && y === 0 && z === 0 ? '' : translateCss(x, y, z)
  }

  get translation(): Point3D {
    const [x = 0, y = 0, z = 0] = parseNumbers(this.element.style.translate, 0)
    return { x: x, y: y, z: z }
  }

  setScale(x: number, y: number, z: number): void {
    this.element.style.scale = x === 1 && y === 1 && z === 1 ? '' : scaleCss(x, y, z)
  }

  get scale(): Point3D {
    const [x = 1, y = x, z = 1] = parseNumbers(this.element.style.scale, 1)
    return { x: x, y: y, z: z }
  }

  setRotation(degrees: number): void {
    this.element.style.rotate = degrees === 0 ? '' : rotateCss(degrees)
  }

  get rotation(): number {
    const [degrees = 0] = parseNumbers(this.element.style.rotate, 0)
    return degrees
  }

  getFrame(): Frame {
    const element = this.element
    const parent = element.parentElement
    const width = element.offsetWidth
    const height = element.offsetHeight
    if (parent === null) return { x: 0, y: 0, width: width, height: height }
    const style = element.style
    if (style.translate === '' && style.scale === '' && style.rotate === '' && style.transform === '') {
      const rect = element.getBoundingClientRect()
      const parentRect = parent.getBoundingClientRect()
      if (Math.abs(rect.width - width) < 1 && Math.abs(rect.height - height) < 1) {
        return {
          x: rect.left - parentRect.left + parent.scrollLeft,
          y: rect.top - parentRect.top + parent.scrollTop,
          width: rect.width,
          height: rect.height,
        }
      }
    }
    const sameOrigin = element.offsetParent === parent
    return {
      x: sameOrigin ? element.offsetLeft + parent.clientLeft : element.offsetLeft - parent.offsetLeft,
      y: sameOrigin ? element.offsetTop + parent.clientTop : element.offsetTop - parent.offsetTop,
      width: width,
      height: height,
    }
  }

  setFrame(frame: Frame): void {
    const element = this.element
    const style = element.style
    if (getComputedStyle(element).position === 'absolute') {
      style.left = `${frame.x}px`
      style.top = `${frame.y}px`
    } else {
      const current = this.getFrame()
      const left = parseFloat(style.left) || 0
      const top = parseFloat(style.top) || 0
      style.left = `${left + frame.x - current.x}px`
      style.top = `${top + frame.y - current.y}px`
    }
    style.width = `${frame.width}px`
    style.height = `${frame.height}px`
  }

  appendChild(child: ViewSpec): void {
    this.element.append(WebView.from(child).element)
  }

  insertBefore(child: ViewSpec, beforeChild: ViewSpec): void {
    this.element.insertBefore(WebView.from(child).element, WebView.from(beforeChild).element)
  }

  removeChild(child: ViewSpec): void {
    const element = WebView.from(child).element
    if (element.parentElement === this.element) element.remove()
  }

  afterUpdate(): void {}

  setGestureRecognizers(gestureRecognizers?: GestureRecognizer[]): void {
    const next: WebGestureRecognizer[] = []
    for (const recognizer of gestureRecognizers ?? []) {
      if (recognizer instanceof WebGestureRecognizer === false) {
        throw new TypeError('Only gesture recognizers created on the web can be attached to a web view.')
      }
      next.push(recognizer)
    }
    for (const recognizer of this.#gestures) {
      if (next.includes(recognizer) === false) recognizer.detach(this)
    }
    this.#gestures = next
    for (const recognizer of next) recognizer.attach(this)
    if (next.length > 0) installGestureListeners()
    if (this.#element !== undefined) this.#updateGestureAttributes()
  }

  /** Removes one recognizer, for example when it is attached to another view. */
  removeGestureRecognizer(recognizer: WebGestureRecognizer): void {
    const index = this.#gestures.indexOf(recognizer)
    if (index === -1) return
    this.#gestures = this.#gestures.filter((existing) => existing !== recognizer)
    recognizer.detach(this)
    if (this.#element !== undefined) this.#updateGestureAttributes()
  }

  #updateGestureAttributes(): void {
    const element = this.element
    const gestures = this.#gestures
    const active = gestures.length > 0
    element.classList.toggle('rn-gesture', active)
    const pans = gestures.some((recognizer) => recognizer.handlesPanning)
    element.style.touchAction = active ? (pans ? 'none' : 'manipulation') : ''
    const formControl = element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement
    const activatable = formControl === false && gestures.some((recognizer) => recognizer.activatesWithKeyboard)
    if (activatable) {
      if (element.hasAttribute('tabindex') === false) {
        element.tabIndex = 0
        this.#addedTabIndex = true
      }
      if (element.hasAttribute('role') === false) {
        element.setAttribute('role', 'button')
        this.#addedRole = true
      }
    } else {
      if (this.#addedTabIndex) element.removeAttribute('tabindex')
      if (this.#addedRole) element.removeAttribute('role')
      this.#addedTabIndex = false
      this.#addedRole = false
    }
    this.interactionChanged(this.isUserInteractionEnabled)
  }

  get isUserInteractionEnabled(): boolean {
    return this.element.style.pointerEvents !== 'none'
  }

  set isUserInteractionEnabled(value: boolean) {
    this.element.style.pointerEvents = value ? '' : 'none'
    this.interactionChanged(value)
  }

  /**
   * Keeps assistive technology in step with interaction on a control, meaning a view with gesture recognizers, as
   * `isUserInteractionEnabled` does for React. Runs when either changes, so the order they are set in does not matter.
   */
  protected interactionChanged(enabled: boolean): void {
    if (enabled || this.#gestures.length === 0) this.element.removeAttribute('aria-disabled')
    else this.element.setAttribute('aria-disabled', 'true')
  }

  animate(duration: number, curve: AnimationCurve, animations: () => void): Animator {
    return new WebAnimator({ duration: duration * 1000, easing: curveEasing(curve) }, animations)
  }

  animateSpring(duration: number, dampingRatio: number, animations: () => void): Animator {
    return new WebAnimator({ duration: duration * 1000, easing: springEasing(dampingRatio) }, animations)
  }

  override dispose(): void {
    this.setGestureRecognizers(undefined)
  }

  static from(view: ViewSpec): WebView {
    if (view instanceof WebView) return view
    throw new TypeError('Expected a view created on the web.')
  }
}
