import { browser, HybridObject, reportUIError } from 'nitro-ui-web'
import { GestureRecognizerState, type GestureRecognizer, type GestureShouldBegin } from '../src/specs/Gestures/GestureRecognizer.nitro'
import type { LongPressGestureRecognizer } from '../src/specs/Gestures/LongPressGestureRecognizer.nitro'
import type { PanGestureRecognizer, Point } from '../src/specs/Gestures/PanGestureRecognizer.nitro'
import type { TapGestureRecognizer } from '../src/specs/Gestures/TapGestureRecognizer.nitro'
import type { View } from '../src/specs/View.nitro'
import { WebView } from './View'

/** UIKit's movement allowance before a tap fails or a pan begins, in points. */
const touchSlop = 10
/** The longest pause between the taps of a multi-tap. */
const multiTapInterval = 350

interface PointerSample {
  x: number
  y: number
  time: number
}

/**
 * One touch sequence, from the first pointer down until every pointer is up. The first recognizer
 * to recognize claims the sequence and the others fail, like UIKit without simultaneous recognition.
 */
class GestureSession {
  readonly pointers = new Map<number, PointerSample>()
  readonly recognizers: WebGestureRecognizer[] = []
  claimedBy: WebGestureRecognizer | undefined

  constructor() {
    globalThis.addEventListener('pointermove', this.#onMove, true)
    globalThis.addEventListener('pointerup', this.#onUp, true)
    globalThis.addEventListener('pointercancel', this.#onCancel, true)
  }

  centroid(): PointerSample {
    let x = 0
    let y = 0
    let time = 0
    for (const pointer of this.pointers.values()) {
      x += pointer.x
      y += pointer.y
      time = Math.max(time, pointer.time)
    }
    const count = Math.max(1, this.pointers.size)
    return { x: x / count, y: y / count, time: time }
  }

  join(recognizer: WebGestureRecognizer) {
    if (this.recognizers.includes(recognizer)) return
    this.recognizers.push(recognizer)
    recognizer.begin(this)
  }

  addPointer(event: PointerEvent) {
    if (this.pointers.has(event.pointerId)) return
    this.pointers.set(event.pointerId, sample(event))
    for (const recognizer of [...this.recognizers]) recognizer.pointersChanged()
  }

  /** Returns whether the recognizer may proceed. Fails every other recognizer in the sequence. */
  claim(recognizer: WebGestureRecognizer): boolean {
    if (this.claimedBy !== undefined) return this.claimedBy === recognizer
    this.claimedBy = recognizer
    for (const other of this.recognizers) {
      if (other !== recognizer) other.fail()
    }
    return true
  }

  remove(recognizer: WebGestureRecognizer) {
    const index = this.recognizers.indexOf(recognizer)
    if (index >= 0) this.recognizers.splice(index, 1)
    this.#endIfDone()
  }

  #onMove = (event: PointerEvent) => {
    if (this.pointers.has(event.pointerId) === false) return
    this.pointers.set(event.pointerId, sample(event))
    for (const recognizer of [...this.recognizers]) recognizer.moved()
  }

  #onUp = (event: PointerEvent) => {
    if (this.pointers.has(event.pointerId) === false) return
    this.pointers.set(event.pointerId, sample(event))
    for (const recognizer of [...this.recognizers]) recognizer.pointerUp(this.pointers.size - 1)
    this.pointers.delete(event.pointerId)
    this.#endIfDone()
  }

  #onCancel = (event: PointerEvent) => {
    if (this.pointers.has(event.pointerId) === false) return
    this.pointers.delete(event.pointerId)
    for (const recognizer of [...this.recognizers]) recognizer.cancel()
    this.#endIfDone()
  }

  #endIfDone() {
    if (this.pointers.size > 0 && this.recognizers.length > 0) return
    globalThis.removeEventListener('pointermove', this.#onMove, true)
    globalThis.removeEventListener('pointerup', this.#onUp, true)
    globalThis.removeEventListener('pointercancel', this.#onCancel, true)
    if (currentSession === this) currentSession = undefined
    for (const recognizer of this.recognizers) recognizer.end(this)
    this.recognizers.length = 0
  }
}

let currentSession: GestureSession | undefined

function sample(event: PointerEvent): PointerSample {
  return { x: event.clientX, y: event.clientY, time: event.timeStamp }
}

/** Adds the recognizers of the view under a pointer to its touch sequence. Bubbling visits the innermost view first. */
export function handlePointerDown(event: PointerEvent, recognizers: readonly WebGestureRecognizer[]): void {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  let session = currentSession
  if (session === undefined) {
    session = new GestureSession()
    currentSession = session
  }
  session.addPointer(event)
  for (const recognizer of recognizers) {
    if (recognizer.isEnabled) session.join(recognizer)
  }
}

/** Shared state and ownership of the gestures attached to a web view. */
export abstract class WebGestureRecognizer extends HybridObject implements GestureRecognizer {
  #owner: WeakRef<WebView> | undefined
  #enabled = true
  #disposed = false
  #state = GestureRecognizerState.Possible
  protected session: GestureSession | undefined

  get state() {
    return this.#state
  }

  get numberOfTouches() {
    return this.session?.pointers.size ?? 0
  }

  get isEnabled() {
    return this.#enabled
  }

  set isEnabled(value: boolean) {
    this.#enabled = value
    if (value === false) this.cancel()
  }

  get owner(): WebView | undefined {
    return this.#owner?.deref()
  }

  /** Whether this recognizer makes the browser leave panning to the app. */
  get capturesPanning(): boolean {
    return false
  }

  /** Whether keyboard users can trigger this recognizer, which makes its view focusable. */
  get acceptsKeyboardActivation(): boolean {
    return false
  }

  /** Recognizes the gesture from the keyboard. Returns whether it was recognized. */
  activateFromKeyboard(): boolean {
    return false
  }

  get isDisposed() {
    return this.#disposed
  }

  attach(owner: WebView) {
    if (this.#disposed) throw new Error('This gesture recognizer was disposed and cannot be attached again.')
    this.#owner = new WeakRef(owner)
  }

  detach(owner: WebView) {
    if (this.owner !== owner) return
    this.cancel()
    this.#owner = undefined
  }

  override dispose() {
    if (this.#disposed) return
    this.cancel()
    this.owner?.releaseGesture(this)
    this.#owner = undefined
    this.#disposed = true
    this.clearCallbacks()
  }

  begin(session: GestureSession) {
    this.session = session
    this.#state = GestureRecognizerState.Possible
    this.started()
  }

  end(session: GestureSession) {
    if (this.session !== session) return
    this.session = undefined
    this.finished()
  }

  fail() {
    const wasActive = this.#state === GestureRecognizerState.Began || this.#state === GestureRecognizerState.Changed
    if (wasActive) {
      this.transition(GestureRecognizerState.Cancelled)
    } else if (this.#state === GestureRecognizerState.Possible) {
      this.#state = GestureRecognizerState.Failed
    }
    this.reset()
    this.#leave()
  }

  cancel() {
    if (this.session === undefined) return
    if (this.#state === GestureRecognizerState.Began || this.#state === GestureRecognizerState.Changed) {
      this.transition(GestureRecognizerState.Cancelled)
    } else {
      this.#state = GestureRecognizerState.Failed
    }
    this.reset()
    this.#leave()
  }

  /** Claims the touch sequence and asks `gestureRecognizerShouldBegin`. Fails and returns false when either declines. */
  protected recognize(): boolean {
    const session = this.session
    const owner = this.owner
    if (session === undefined || owner === undefined) return false
    let allowed: boolean
    try {
      allowed = this.shouldBegin(owner)
    } catch (error) {
      reportUIError(error)
      allowed = false
    }
    if (allowed === false || session.claim(this) === false) {
      this.fail()
      return false
    }
    return true
  }

  protected transition(state: GestureRecognizerState) {
    this.#state = state
    const owner = this.owner
    if (owner === undefined) return
    try {
      this.notify(owner)
    } catch (error) {
      reportUIError(error)
    }
  }

  protected finishRecognition(state: GestureRecognizerState) {
    this.transition(state)
    this.#leave()
  }

  #leave() {
    const session = this.session
    this.session = undefined
    session?.remove(this)
  }

  pointersChanged() {}
  moved() {}
  pointerUp(_remaining: number) {}
  protected started() {}
  protected finished() {}
  protected reset() {}
  protected abstract shouldBegin(owner: View): boolean
  protected abstract notify(owner: View): void
  protected abstract clearCallbacks(): void
}

function distance(from: PointerSample, to: PointerSample) {
  return Math.hypot(to.x - from.x, to.y - from.y)
}

export class WebTapGestureRecognizer extends WebGestureRecognizer implements TapGestureRecognizer {
  numberOfTapsRequired = 1
  numberOfTouchesRequired = 1
  gestureRecognizerShouldBegin?: GestureShouldBegin<TapGestureRecognizer>
  onTap?: (recognizer: TapGestureRecognizer, view: View) => void

  #start: PointerSample | undefined
  #maxTouches = 0
  #taps = 0
  #lastTapTime = 0
  #tapTimer: number | undefined

  override get acceptsKeyboardActivation() {
    return true
  }

  /** Enter and Space act as a single one-finger tap, like a press on a browser button. */
  override activateFromKeyboard() {
    const owner = this.owner
    if (owner === undefined || this.isEnabled === false || this.session !== undefined) return false
    if (this.numberOfTapsRequired !== 1 || this.numberOfTouchesRequired !== 1) return false
    let allowed: boolean
    try {
      allowed = this.shouldBegin(owner)
    } catch (error) {
      reportUIError(error)
      allowed = false
    }
    if (allowed === false) return false
    this.transition(GestureRecognizerState.Ended)
    return true
  }

  protected override started() {
    const session = this.session
    if (session === undefined) return
    this.#start = session.centroid()
    this.#maxTouches = session.pointers.size
    if (this.#start.time - this.#lastTapTime > multiTapInterval) this.#taps = 0
    browser.clearTimeout(this.#tapTimer)
  }

  override pointersChanged() {
    this.#maxTouches = Math.max(this.#maxTouches, this.session?.pointers.size ?? 0)
  }

  override moved() {
    const session = this.session
    const start = this.#start
    if (session === undefined || start === undefined) return
    if (distance(start, session.centroid()) > touchSlop) this.fail()
  }

  override pointerUp(remaining: number) {
    const session = this.session
    if (session === undefined || remaining > 0) return
    if (this.#maxTouches !== this.numberOfTouchesRequired) {
      this.fail()
      return
    }
    this.#taps += 1
    this.#lastTapTime = session.centroid().time
    if (this.#taps < this.numberOfTapsRequired) {
      // Wait for the next tap. A new touch sequence that reaches this view continues the count.
      this.#tapTimer = browser.setTimeout(() => {
        this.#taps = 0
      }, multiTapInterval)
      return
    }
    this.#taps = 0
    if (this.recognize()) this.finishRecognition(GestureRecognizerState.Ended)
  }

  protected override reset() {
    this.#start = undefined
  }

  protected shouldBegin(owner: View) {
    return this.gestureRecognizerShouldBegin?.(this, owner) ?? true
  }

  protected notify(owner: View) {
    if (this.state === GestureRecognizerState.Ended) this.onTap?.(this, owner)
  }

  protected clearCallbacks() {
    this.onTap = undefined
    this.gestureRecognizerShouldBegin = undefined
  }
}

export class WebPanGestureRecognizer extends WebGestureRecognizer implements PanGestureRecognizer {
  maximumNumberOfTouches = Number.MAX_SAFE_INTEGER
  minimumNumberOfTouches = 1
  gestureRecognizerShouldBegin?: GestureShouldBegin<PanGestureRecognizer>
  onPan?: (recognizer: PanGestureRecognizer, view: View) => void

  #start: PointerSample | undefined
  #offset = { x: 0, y: 0 }
  #samples: PointerSample[] = []
  #last: PointerSample | undefined

  override get capturesPanning() {
    return true
  }

  translation(inParent: View): Point {
    const current = this.#last
    const start = this.#start
    if (current === undefined || start === undefined) return { x: 0, y: 0 }
    const scale = viewScale(inParent)
    return { x: (current.x - start.x + this.#offset.x) / scale, y: (current.y - start.y + this.#offset.y) / scale }
  }

  velocity(inParent: View): Point {
    const recent = this.#samples
    const first = recent[0]
    const last = recent.at(-1)
    if (first === undefined || last === undefined || last.time <= first.time) return { x: 0, y: 0 }
    const seconds = (last.time - first.time) / 1000
    const scale = viewScale(inParent)
    return { x: (last.x - first.x) / seconds / scale, y: (last.y - first.y) / seconds / scale }
  }

  protected override started() {
    const session = this.session
    if (session === undefined) return
    const start = session.centroid()
    this.#start = start
    this.#last = start
    this.#offset = { x: 0, y: 0 }
    this.#samples = [start]
  }

  override pointersChanged() {
    // Keep the translation continuous when a finger joins.
    const session = this.session
    const start = this.#start
    const last = this.#last
    if (session === undefined || start === undefined || last === undefined) return
    const next = session.centroid()
    this.#offset = { x: this.#offset.x + last.x - start.x, y: this.#offset.y + last.y - start.y }
    this.#start = next
    this.#last = next
  }

  override moved() {
    const session = this.session
    const start = this.#start
    if (session === undefined || start === undefined) return
    const current = session.centroid()
    this.#last = current
    this.#samples.push(current)
    this.#samples = this.#samples.filter((value) => current.time - value.time <= 100)
    if (this.state === GestureRecognizerState.Began || this.state === GestureRecognizerState.Changed) {
      this.transition(GestureRecognizerState.Changed)
      return
    }
    const touches = session.pointers.size
    if (touches < this.minimumNumberOfTouches || touches > this.maximumNumberOfTouches) return
    const moved = Math.hypot(current.x - start.x + this.#offset.x, current.y - start.y + this.#offset.y)
    if (moved < touchSlop) return
    if (this.recognize()) this.transition(GestureRecognizerState.Began)
  }

  override pointerUp(remaining: number) {
    if (remaining > 0) return
    if (this.state === GestureRecognizerState.Began || this.state === GestureRecognizerState.Changed) {
      this.finishRecognition(GestureRecognizerState.Ended)
    } else {
      this.fail()
    }
  }

  protected shouldBegin(owner: View) {
    return this.gestureRecognizerShouldBegin?.(this, owner) ?? true
  }

  protected notify(owner: View) {
    this.onPan?.(this, owner)
  }

  protected clearCallbacks() {
    this.onPan = undefined
    this.gestureRecognizerShouldBegin = undefined
  }
}

export class WebLongPressGestureRecognizer extends WebGestureRecognizer implements LongPressGestureRecognizer {
  minimumPressDuration = 0.5
  allowableMovement = 10
  numberOfTapsRequired = 0
  numberOfTouchesRequired = 1
  gestureRecognizerShouldBegin?: GestureShouldBegin<LongPressGestureRecognizer>
  onLongPress?: (recognizer: LongPressGestureRecognizer, view: View) => void

  #start: PointerSample | undefined
  #timer: number | undefined
  #taps = 0
  #lastTapTime = 0

  /** A long press without a delay works as a press, so the keyboard can trigger it like a button. */
  override get acceptsKeyboardActivation() {
    return this.minimumPressDuration <= 0 && this.numberOfTapsRequired === 0 && this.numberOfTouchesRequired === 1
  }

  override activateFromKeyboard() {
    const owner = this.owner
    if (owner === undefined || this.isEnabled === false || this.session !== undefined || this.acceptsKeyboardActivation === false) return false
    let allowed: boolean
    try {
      allowed = this.shouldBegin(owner)
    } catch (error) {
      reportUIError(error)
      allowed = false
    }
    if (allowed === false) return false
    this.transition(GestureRecognizerState.Began)
    this.transition(GestureRecognizerState.Ended)
    return true
  }

  protected override started() {
    const session = this.session
    if (session === undefined) return
    const start = session.centroid()
    this.#start = start
    if (start.time - this.#lastTapTime > multiTapInterval) this.#taps = 0
    this.#schedule()
  }

  override pointersChanged() {
    this.#schedule()
  }

  override moved() {
    const session = this.session
    const start = this.#start
    if (session === undefined || start === undefined) return
    const active = this.state === GestureRecognizerState.Began || this.state === GestureRecognizerState.Changed
    if (active) {
      this.transition(GestureRecognizerState.Changed)
      return
    }
    if (distance(start, session.centroid()) > this.allowableMovement) this.fail()
  }

  override pointerUp(remaining: number) {
    if (remaining > 0) return
    if (this.state === GestureRecognizerState.Began || this.state === GestureRecognizerState.Changed) {
      this.finishRecognition(GestureRecognizerState.Ended)
      return
    }
    if (this.#taps < this.numberOfTapsRequired) {
      this.#taps += 1
      this.#lastTapTime = this.session?.centroid().time ?? 0
    }
    this.fail()
  }

  protected override reset() {
    browser.clearTimeout(this.#timer)
    this.#timer = undefined
    this.#start = undefined
  }

  #schedule() {
    browser.clearTimeout(this.#timer)
    this.#timer = undefined
    const session = this.session
    if (session === undefined || session.pointers.size !== this.numberOfTouchesRequired) return
    if (this.#taps < this.numberOfTapsRequired) return
    this.#timer = browser.setTimeout(() => {
      this.#timer = undefined
      this.#taps = 0
      if (this.recognize()) this.transition(GestureRecognizerState.Began)
    }, Math.max(0, this.minimumPressDuration) * 1000)
  }

  protected shouldBegin(owner: View) {
    return this.gestureRecognizerShouldBegin?.(this, owner) ?? true
  }

  protected notify(owner: View) {
    this.onLongPress?.(this, owner)
  }

  protected clearCallbacks() {
    this.onLongPress = undefined
    this.gestureRecognizerShouldBegin = undefined
  }
}

/** How many screen pixels one point of the view covers, including ancestor scale transforms. */
function viewScale(view: View): number {
  if ((view instanceof WebView) === false) return 1
  const element = view.element
  if (element.offsetWidth === 0) return 1
  const rendered = element.getBoundingClientRect().width
  if (rendered === 0) return 1
  return rendered / element.offsetWidth
}
