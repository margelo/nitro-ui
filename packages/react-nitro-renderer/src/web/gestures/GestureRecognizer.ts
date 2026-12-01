import { WebHybridObject } from 'react-nitro-core/web'
import { GestureRecognizerState } from '../../specs/Gestures/GestureRecognizerState'
import type { GestureRecognizer as GestureRecognizerSpec } from '../../specs/Gestures/GestureRecognizer.nitro'
import type { WebView } from '../hybrids/WebView'

export interface PointerSample {
  readonly id: number
  readonly x: number
  readonly y: number
  readonly time: number
}

/** The pointers of one touch sequence, shared by every recognizer on the touched views. */
export interface GestureSession {
  readonly pointers: ReadonlyMap<number, PointerSample>
  readonly startPointers: ReadonlyMap<number, PointerSample>
  /** Recognizers compete; the first to recognize makes the others fail. */
  claim(recognizer: WebGestureRecognizer): boolean
  capture(recognizer: WebGestureRecognizer): void
}

export function reportCallbackError(error: unknown): void {
  if (typeof reportError === 'function') reportError(error)
  else console.error(error)
}

/** Base of web gesture recognizers. Mirrors UIKit's state machine for one view. */
export abstract class WebGestureRecognizer extends WebHybridObject implements GestureRecognizerSpec {
  #enabled = true
  #state = GestureRecognizerState.Possible
  #view: WebView | undefined
  #disposed = false
  #session: GestureSession | undefined

  get isEnabled(): boolean {
    return this.#enabled
  }

  set isEnabled(value: boolean) {
    this.#enabled = value
    if (value === false) this.cancelSession()
  }

  get session(): GestureSession | undefined {
    return this.#session
  }

  get state(): GestureRecognizerState {
    return this.#state
  }

  get numberOfTouches(): number {
    return this.session?.pointers.size ?? 0
  }

  get view(): WebView | undefined {
    return this.#view
  }

  /** Whether the recognizer needs the browser to leave panning to it. */
  abstract readonly handlesPanning: boolean
  /** Whether keyboard activation should trigger this recognizer. */
  abstract readonly activatesWithKeyboard: boolean

  attach(view: WebView): void {
    if (this.#disposed) throw new Error('A disposed gesture recognizer cannot be attached again.')
    if (this.#view !== undefined && this.#view !== view) this.#view.removeGestureRecognizer(this)
    this.#view = view
  }

  detach(view: WebView): void {
    if (this.#view !== view) return
    this.cancelSession()
    this.#view = undefined
  }

  override dispose(): void {
    this.#view?.removeGestureRecognizer(this)
    this.#view = undefined
    this.#disposed = true
    this.clearCallback()
  }

  protected abstract clearCallback(): void
  protected abstract notify(): void

  begin(session: GestureSession): void {
    this.#session = session
    this.#state = GestureRecognizerState.Possible
    this.started()
  }

  protected setState(state: GestureRecognizerState): void {
    this.#state = state
    if (state === GestureRecognizerState.Failed || state === GestureRecognizerState.Possible) return
    try {
      this.notify()
    } catch (error) {
      reportCallbackError(error)
    }
  }

  /** Called by the session when another recognizer won. */
  preempt(): void {
    const state = this.#state
    if (state === GestureRecognizerState.Began || state === GestureRecognizerState.Changed) {
      this.setState(GestureRecognizerState.Cancelled)
    } else if (state === GestureRecognizerState.Possible) {
      this.#state = GestureRecognizerState.Failed
    }
    this.stopped()
  }

  cancelSession(): void {
    if (this.session === undefined) return
    this.cancelled()
    this.finish()
  }

  finish(): void {
    this.stopped()
    this.#session = undefined
    queueMicrotask(() => {
      if (this.#session === undefined) this.#state = GestureRecognizerState.Possible
    })
  }

  get isActive(): boolean {
    const state = this.#state
    return state === GestureRecognizerState.Possible || state === GestureRecognizerState.Began || state === GestureRecognizerState.Changed
  }

  protected started(): void {}
  protected stopped(): void {}
  abstract pointerDown(pointer: PointerSample): void
  abstract pointerMove(pointer: PointerSample, previous: PointerSample): void
  abstract pointerUp(pointer: PointerSample, inside: boolean): void
  cancelled(): void {
    const state = this.#state
    if (state === GestureRecognizerState.Began || state === GestureRecognizerState.Changed) {
      this.setState(GestureRecognizerState.Cancelled)
    } else if (state === GestureRecognizerState.Possible) {
      this.#state = GestureRecognizerState.Failed
    }
  }

  keyDown(): void {}
  keyUp(): void {}

  protected fail(): void {
    this.#state = GestureRecognizerState.Failed
    this.stopped()
  }
}

export function distance(a: PointerSample, b: PointerSample): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}
