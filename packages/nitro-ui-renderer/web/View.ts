import { cssColor, HybridObject, layout, type LayoutFrame, type LayoutOwner } from 'nitro-ui-web'
import type { AnimationCurve } from '../src/specs/Animations/AnimationCurve'
import type { BoxShadowOptions, ContainerView, LinearGradientOptions } from '../src/specs/ContainerView.nitro'
import type { Corner } from '../src/specs/Corner'
import type { EdgeInsets } from '../src/specs/EdgeInsets'
import type { Frame } from '../src/specs/Frame'
import type { GestureRecognizer } from '../src/specs/Gestures/GestureRecognizer.nitro'
import type { CornerCurve, Point3D, View } from '../src/specs/View.nitro'
import { curveTimingFunction, setAnimatableStyle, springTimingFunction, WebAnimator } from './animation'
import { createViewElement } from './dom'
import { handlePointerDown, WebGestureRecognizer } from './gestures'
import { windowSafeAreaInsets, zeroInsets } from './safeArea'

const allCorners: readonly Corner[] = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight']
const cornerProperties = {
  topLeft: 'border-top-left-radius',
  topRight: 'border-top-right-radius',
  bottomLeft: 'border-bottom-left-radius',
  bottomRight: 'border-bottom-right-radius',
} as const

function requireFinite(name: string, values: number[]) {
  if (values.every(Number.isFinite)) return
  throw new Error(`Invalid ${name} (${values.join(', ')}): expected finite numbers.`)
}

export interface WebViewOptions {
  /** The element this view draws into. Defaults to a new `div`. */
  element?: HTMLElement
  /** Whether layout asks this view for its content size through {@linkcode WebView.measure}. */
  measured?: boolean
}

/** A view drawn with an absolutely positioned DOM element. Layout runs in the WebAssembly engine. */
export abstract class WebView extends HybridObject implements View, LayoutOwner {
  readonly element: HTMLElement
  readonly #node: number
  #parent: WebView | undefined
  #frame: Frame = { x: 0, y: 0, width: 0, height: 0 }
  #border: HTMLElement | undefined
  #borderWidth: number | undefined
  #borderColor: number | undefined = 0x000000ff
  #backgroundColor: number | undefined
  #opacity = 1
  #cornerRadius = 0
  #maskedCorners: Corner[] = [...allCorners]
  #cornerCurve: CornerCurve = 'circular'
  #translation: Point3D = { x: 0, y: 0, z: 0 }
  #scale: Point3D = { x: 1, y: 1, z: 1 }
  #rotation = 0
  #clipsToBounds = false
  #userInteractionEnabled = true
  #gestures: WebGestureRecognizer[] = []

  constructor(options: WebViewOptions = {}) {
    super()
    this.element = options.element ?? createViewElement()
    this.#node = layout.create(this, options.measured ?? false)
  }

  /** The element that holds child view elements. */
  protected get childContainer(): HTMLElement {
    return this.element
  }

  /** The element whose `overflow` clips children when {@linkcode clipsToBounds} is set. */
  protected get clipElement(): HTMLElement {
    return this.element
  }

  /** Returns the child as a web view, or throws when this view type doesn't accept it. */
  protected acceptChild(child: View): WebView {
    if ((child instanceof WebView) === false) throw new Error('Expected a view created by the web renderer.')
    return child
  }

  get layoutNodePtr() {
    return this.#node
  }

  protected get layoutNode() {
    return this.#node
  }

  get parent(): View | undefined {
    return this.#parent
  }

  get parentView(): WebView | undefined {
    return this.#parent
  }

  get frame(): Frame {
    return this.#frame
  }

  get safeAreaInsets(): EdgeInsets {
    const root = this.#windowRoot()
    if (root === undefined) return zeroInsets
    const window = windowSafeAreaInsets()
    // Layout offsets leave out transforms, so a screen sliding in already gets the insets it has once it's in place.
    let x = 0
    let y = 0
    let element: HTMLElement = this.element
    while (element !== root) {
      x += element.offsetLeft
      y += element.offsetTop
      const parent = element.offsetParent
      if ((parent instanceof HTMLElement) === false) break
      element = parent
    }
    const width = this.element.offsetWidth
    const height = this.element.offsetHeight
    const clamp = (value: number, limit: number) => Math.min(Math.max(0, value), Math.max(0, limit))
    return {
      top: clamp(window.top - y, height),
      right: clamp(window.right - (root.clientWidth - x - width), width),
      bottom: clamp(window.bottom - (root.clientHeight - y - height), height),
      left: clamp(window.left - x, width),
    }
  }

  #windowRoot(): HTMLElement | undefined {
    const root = this.element.closest('.nitro-window')
    if (root instanceof HTMLElement) return root
    return undefined
  }

  //#region Layout

  applyLayoutFrame(frame: LayoutFrame) {
    this.setFrame(frame)
  }

  getFrame(): Frame {
    return { x: this.#frame.x, y: this.#frame.y, width: this.#frame.width, height: this.#frame.height }
  }

  getFrameInWindow(): Frame {
    const rect = this.element.getBoundingClientRect()
    let top: WebView = this
    while (top.#parent !== undefined) top = top.#parent
    const origin = (this.#windowRoot() ?? top.element).getBoundingClientRect()
    return { x: rect.left - origin.left, y: rect.top - origin.top, width: rect.width, height: rect.height }
  }

  setFrame(frame: Frame) {
    const previous = this.#frame
    this.#frame = { x: frame.x, y: frame.y, width: frame.width, height: frame.height }
    const style = this.element.style
    style.left = `${frame.x}px`
    style.top = `${frame.y}px`
    style.width = `${frame.width}px`
    style.height = `${frame.height}px`
    this.frameChanged(previous)
  }

  /** Runs after each frame change, for subclasses that draw in pixels. */
  protected frameChanged(_previous: Frame) {}

  afterUpdate() {}

  //#endregion

  //#region Style

  get backgroundColor() {
    return this.#backgroundColor
  }

  setBackgroundColor(color?: number) {
    const css = color === undefined ? undefined : cssColor(color)
    this.#backgroundColor = color
    this.backgroundReplaced()
    setAnimatableStyle(this.element, 'background-color', css)
  }

  /** Runs when a solid color replaces the background. */
  protected backgroundReplaced() {}

  get opacity() {
    return this.#opacity
  }

  set opacity(value: number) {
    this.#opacity = value
    setAnimatableStyle(this.element, 'opacity', value === 1 ? undefined : String(value))
  }

  setHidden(hidden: boolean) {
    this.element.style.display = hidden ? 'none' : ''
  }

  #borderElement(): HTMLElement {
    if (this.#border !== undefined) return this.#border
    const border = document.createElement('div')
    border.className = 'nitro-border'
    border.style.borderColor = this.#borderColor === undefined ? 'transparent' : cssColor(this.#borderColor)
    this.element.append(border)
    this.#border = border
    return border
  }

  get borderWidth() {
    return this.#borderWidth
  }

  set borderWidth(value: number | undefined) {
    this.#borderWidth = value
    if (value === undefined && this.#border === undefined) return
    setAnimatableStyle(this.#borderElement(), 'border-width', value === undefined ? undefined : `${value}px`)
  }

  get borderColor() {
    return this.#borderColor
  }

  setBorderColor(color?: number) {
    const css = color === undefined ? 'transparent' : cssColor(color)
    this.#borderColor = color
    setAnimatableStyle(this.#borderElement(), 'border-color', css)
  }

  get cornerRadius() {
    return this.#cornerRadius
  }

  set cornerRadius(value: number) {
    this.#cornerRadius = value
    this.#updateCorners()
  }

  get maskedCorners() {
    return [...this.#maskedCorners]
  }

  set maskedCorners(value: Corner[]) {
    this.#maskedCorners = [...value]
    this.#updateCorners()
  }

  get cornerCurve() {
    return this.#cornerCurve
  }

  set cornerCurve(value: CornerCurve) {
    this.#cornerCurve = value
    // Browsers without `corner-shape` keep circular corners.
    if (value === 'continuous') {
      this.element.style.setProperty('corner-shape', 'squircle')
    } else {
      this.element.style.removeProperty('corner-shape')
    }
  }

  #updateCorners() {
    const radius = Math.max(0, this.#cornerRadius)
    for (const corner of allCorners) {
      const rounded = radius > 0 && this.#maskedCorners.includes(corner)
      setAnimatableStyle(this.element, cornerProperties[corner], rounded ? `${radius}px` : undefined)
    }
  }

  get clipsToBounds() {
    return this.#clipsToBounds
  }

  set clipsToBounds(value: boolean) {
    this.#clipsToBounds = value
    this.clipElement.style.overflow = value ? 'hidden' : ''
  }

  get isUserInteractionEnabled() {
    return this.#userInteractionEnabled
  }

  set isUserInteractionEnabled(value: boolean) {
    this.#userInteractionEnabled = value
    // Inherited, so the whole subtree stops receiving pointers like a UIKit view.
    this.element.style.pointerEvents = value ? '' : 'none'
  }

  //#endregion

  //#region Transform

  get translation(): Point3D {
    return { x: this.#translation.x, y: this.#translation.y, z: this.#translation.z }
  }

  setTranslation(x: number, y: number, z: number) {
    requireFinite('translation', [x, y, z])
    this.#translation = { x: x, y: y, z: z }
    this.#updateTransform()
  }

  get scale(): Point3D {
    return { x: this.#scale.x, y: this.#scale.y, z: this.#scale.z }
  }

  setScale(x: number, y: number, z: number) {
    requireFinite('scale', [x, y, z])
    this.#scale = { x: x, y: y, z: z }
    this.#updateTransform()
  }

  get rotation() {
    return this.#rotation
  }

  setRotation(degrees: number) {
    requireFinite('rotation', [degrees])
    this.#rotation = degrees
    this.#updateTransform()
  }

  #updateTransform() {
    const translation = this.#translation
    const scale = this.#scale
    const identity = translation.x === 0 && translation.y === 0 && translation.z === 0 &&
      scale.x === 1 && scale.y === 1 && scale.z === 1 && this.#rotation === 0
    let transform: string | undefined
    if (identity === false) {
      transform = `translate3d(${translation.x}px, ${translation.y}px, ${translation.z}px) rotate(${this.#rotation}deg) scale3d(${scale.x}, ${scale.y}, ${scale.z})`
    }
    setAnimatableStyle(this.element, 'transform', transform)
  }

  //#endregion

  //#region Children

  appendChild(child: View) {
    const view = this.acceptChild(child)
    this.childContainer.append(view.element)
    view.#parent = this
  }

  insertBefore(child: View, beforeChild: View) {
    const view = this.acceptChild(child)
    const before = this.acceptChild(beforeChild)
    if (view === before) return
    if (before.element.parentElement !== this.childContainer) throw new Error('The reference view is not a child of this view.')
    this.childContainer.insertBefore(view.element, before.element)
    view.#parent = this
  }

  removeChild(child: View) {
    const view = this.acceptChild(child)
    if (view.#parent !== this) return
    view.element.remove()
    view.#parent = undefined
  }

  /** Makes this view the child's parent without moving its element, for containers that place child elements themselves. */
  protected adoptChild(child: View): WebView {
    const view = this.acceptChild(child)
    view.#parent = this
    return view
  }

  /** Clears the parent set by {@linkcode adoptChild}. Returns whether this view was the parent. */
  protected releaseChild(child: WebView): boolean {
    if (child.#parent !== this) return false
    child.#parent = undefined
    return true
  }

  //#endregion

  //#region Gestures

  setGestureRecognizers(gestureRecognizers?: GestureRecognizer[]) {
    const next = (gestureRecognizers ?? []).map((gesture) => {
      if ((gesture instanceof WebGestureRecognizer) === false) throw new Error('Expected a gesture recognizer created by the web renderer.')
      if (gesture.isDisposed) throw new Error('A disposed gesture recognizer cannot be attached.')
      return gesture
    })
    for (const gesture of this.#gestures) gesture.detach(this)
    for (const gesture of next) {
      const previousOwner = gesture.owner
      if (previousOwner !== undefined && previousOwner !== this) previousOwner.releaseGesture(gesture)
      gesture.attach(this)
    }
    this.#gestures = next
    this.#updateGestureListener()
  }

  /** Forgets a gesture that moved to another view or was disposed. */
  releaseGesture(gesture: WebGestureRecognizer) {
    gesture.detach(this)
    this.#gestures = this.#gestures.filter((candidate) => candidate !== gesture)
    this.#updateGestureListener()
  }

  #onPointerDown = (event: PointerEvent) => {
    handlePointerDown(event, this.#gestures)
  }

  #onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== this.element || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === ' ') {
      // Browser buttons activate on Space's release, and the press would otherwise scroll the page.
      event.preventDefault()
      return
    }
    if (event.key === 'Enter') this.#activateFromKeyboard(event)
  }

  #onKeyUp = (event: KeyboardEvent) => {
    if (event.target === this.element && event.key === ' ') this.#activateFromKeyboard(event)
  }

  #activateFromKeyboard(event: KeyboardEvent) {
    for (const gesture of this.#gestures) {
      if (gesture.activateFromKeyboard()) {
        event.preventDefault()
        return
      }
    }
  }

  #updateKeyboardAccess() {
    const element = this.element
    const activatable = this.#gestures.some((gesture) => gesture.acceptsKeyboardActivation)
    if (activatable === false) {
      if (element.dataset.nitroKeyboard === undefined) return
      delete element.dataset.nitroKeyboard
      element.removeAttribute('tabindex')
      if (element.getAttribute('role') === 'button') element.removeAttribute('role')
      element.removeEventListener('keydown', this.#onKeyDown)
      element.removeEventListener('keyup', this.#onKeyUp)
      return
    }
    if (element.dataset.nitroKeyboard !== undefined) return
    element.dataset.nitroKeyboard = ''
    element.tabIndex = 0
    if (element.hasAttribute('role') === false) element.setAttribute('role', 'button')
    element.addEventListener('keydown', this.#onKeyDown)
    element.addEventListener('keyup', this.#onKeyUp)
  }

  #updateGestureListener() {
    const style = this.element.style
    this.#updateKeyboardAccess()
    if (this.#gestures.length === 0) {
      this.element.removeEventListener('pointerdown', this.#onPointerDown)
      style.removeProperty('touch-action')
      style.removeProperty('cursor')
      return
    }
    this.element.addEventListener('pointerdown', this.#onPointerDown)
    const pans = this.#gestures.some((gesture) => gesture.capturesPanning)
    if (pans) {
      style.touchAction = 'none'
    } else {
      style.removeProperty('touch-action')
    }
    style.cursor = 'pointer'
  }

  //#endregion

  animate(duration: number, curve: AnimationCurve, animations: () => void) {
    return new WebAnimator(duration, curveTimingFunction(curve), animations)
  }

  animateSpring(duration: number, dampingRatio: number, animations: () => void) {
    if (Number.isFinite(dampingRatio) === false || dampingRatio < 0) {
      throw new RangeError(`Invalid damping ratio ${dampingRatio}: expected a finite, non-negative number.`)
    }
    return new WebAnimator(duration, springTimingFunction(dampingRatio), animations)
  }
}

/** Projects a gradient's unit-square endpoints onto the CSS gradient line of a box. */
function cssGradient(gradient: LinearGradientOptions, colors: string[], width: number, height: number): string {
  const start = gradient.start ?? { x: 0.5, y: 0 }
  const end = gradient.end ?? { x: 0.5, y: 1 }
  const startX = start.x * width
  const startY = start.y * height
  const deltaX = end.x * width - startX
  const deltaY = end.y * height - startY
  const first = colors[0] ?? 'transparent'
  if (deltaX === 0 && deltaY === 0) return `linear-gradient(${first}, ${first})`
  // CSS measures angles clockwise from "to top".
  const angle = Math.atan2(deltaX, -deltaY)
  const directionX = Math.sin(angle)
  const directionY = -Math.cos(angle)
  const length = Math.abs(width * directionX) + Math.abs(height * directionY)
  const locations = gradient.locations ?? colors.map((_, index) => index / Math.max(1, colors.length - 1))
  const stops = colors.map((color, index) => {
    const location = locations[index] ?? 1
    const x = startX + deltaX * location - width / 2
    const y = startY + deltaY * location - height / 2
    const position = length === 0 ? 0 : ((x * directionX + y * directionY) + length / 2) / length
    return `${color} ${(position * 100).toFixed(3)}%`
  })
  return `linear-gradient(${angle}rad, ${stops.join(', ')})`
}

function validateGradient(gradient: LinearGradientOptions): string[] {
  if (gradient.colors.length < 2) throw new Error('Linear gradients require at least two colors.')
  const colors = gradient.colors.map((color) => {
    if (Number.isInteger(color) === false || color < 0 || color > 0xffffffff) {
      throw new Error('Gradient colors must be integers in 0xRRGGBBAA format.')
    }
    return cssColor(color)
  })
  const locations = gradient.locations
  if (locations !== undefined) {
    if (locations.length !== colors.length) throw new Error('Gradient locations must match the number of colors.')
    let previous = 0
    for (const location of locations) {
      if (Number.isFinite(location) === false || location < previous || location > 1) {
        throw new Error('Gradient locations must be ascending values between zero and one.')
      }
      previous = location
    }
  }
  const points = [gradient.start?.x ?? 0, gradient.start?.y ?? 0, gradient.end?.x ?? 0, gradient.end?.y ?? 0]
  if (points.every(Number.isFinite) === false) throw new Error('Gradient start and end coordinates must be finite.')
  return colors
}

function cssShadow(shadow: BoxShadowOptions): string {
  const values = [shadow.offsetX, shadow.offsetY, shadow.blurRadius, shadow.spreadDistance]
  if (values.every(Number.isFinite) === false) throw new Error('Box shadow offsets, blur, and spread must be finite.')
  if (shadow.blurRadius < 0) throw new Error('Box shadow blur radius must not be negative.')
  const inset = shadow.inset ? 'inset ' : ''
  return `${inset}${shadow.offsetX}px ${shadow.offsetY}px ${shadow.blurRadius}px ${shadow.spreadDistance}px ${cssColor(shadow.color)}`
}

/** The ordinary container view, also used for window roots and list cells. */
export class WebContainerView extends WebView implements ContainerView {
  #gradient: { options: LinearGradientOptions; colors: string[] } | undefined
  /** Called after layout sets this view's frame. List cells use it to learn their size. */
  onFrameChanged: ((frame: Frame, previous: Frame) => void) | undefined

  setBackgroundGradient(gradient: LinearGradientOptions) {
    const colors = validateGradient(gradient)
    setAnimatableStyle(this.element, 'background-color', undefined)
    this.#gradient = { options: gradient, colors: colors }
    this.#drawGradient()
  }

  setBoxShadows(shadows: BoxShadowOptions[]) {
    const css = shadows.map(cssShadow)
    setAnimatableStyle(this.element, 'box-shadow', css.length === 0 ? undefined : css.join(', '))
  }

  protected override backgroundReplaced() {
    if (this.#gradient === undefined) return
    this.#gradient = undefined
    this.element.style.removeProperty('background-image')
  }

  protected override frameChanged(previous: Frame) {
    if (this.#gradient !== undefined) this.#drawGradient()
    this.onFrameChanged?.(this.frame, previous)
  }

  #drawGradient() {
    const gradient = this.#gradient
    if (gradient === undefined) return
    const frame = this.frame
    this.element.style.backgroundImage = cssGradient(gradient.options, gradient.colors, frame.width, frame.height)
  }
}
