import { GestureRecognizerState } from '../../specs/Gestures/GestureRecognizerState'
import type { LongPressGestureRecognizer as LongPressSpec } from '../../specs/Gestures/LongPressGestureRecognizer.nitro'
import type { PanGestureRecognizer as PanSpec, Point } from '../../specs/Gestures/PanGestureRecognizer.nitro'
import type { TapGestureRecognizer as TapSpec } from '../../specs/Gestures/TapGestureRecognizer.nitro'
import type { View } from '../../specs/View.nitro'
import { distance, WebGestureRecognizer, type PointerSample } from './GestureRecognizer'

const tapSlop = 10
const panSlop = 10
const multiTapInterval = 350

export class TapGestureRecognizer extends WebGestureRecognizer implements TapSpec {
  numberOfTapsRequired = 1
  numberOfTouchesRequired = 1
  onTap?: (recognizer: TapSpec) => void
  readonly handlesPanning = false
  readonly activatesWithKeyboard = true
  #taps = 0
  #lastTapTime = 0
  #maxTouches = 0

  protected clearCallback(): void {
    this.onTap = undefined
  }

  protected notify(): void {
    this.onTap?.(this)
  }

  protected override started(): void {
    this.#maxTouches = 0
    if (performance.now() - this.#lastTapTime > multiTapInterval) this.#taps = 0
  }

  pointerDown(): void {
    this.#maxTouches = Math.max(this.#maxTouches, this.numberOfTouches)
    if (this.#maxTouches > this.numberOfTouchesRequired) this.fail()
  }

  pointerMove(pointer: PointerSample): void {
    const start = this.session?.startPointers.get(pointer.id)
    if (start !== undefined && distance(start, pointer) > tapSlop) this.fail()
  }

  pointerUp(_pointer: PointerSample, inside: boolean): void {
    if (this.state !== GestureRecognizerState.Possible) return
    if (inside === false || this.#maxTouches !== this.numberOfTouchesRequired) {
      this.fail()
      return
    }
    if ((this.session?.pointers.size ?? 0) > 1) return
    this.#taps++
    this.#lastTapTime = performance.now()
    if (this.#taps < this.numberOfTapsRequired) return
    this.#taps = 0
    if (this.session?.claim(this) === false) return
    this.setState(GestureRecognizerState.Ended)
  }

  override keyUp(): void {
    this.setState(GestureRecognizerState.Ended)
    queueMicrotask(() => {
      if (this.session === undefined) this.setState(GestureRecognizerState.Possible)
    })
  }
}

export class LongPressGestureRecognizer extends WebGestureRecognizer implements LongPressSpec {
  minimumPressDuration = 0.5
  allowableMovement = 10
  numberOfTapsRequired = 0
  numberOfTouchesRequired = 1
  onLongPress?: (recognizer: LongPressSpec) => void
  readonly handlesPanning = false
  readonly activatesWithKeyboard = true
  #timer: ReturnType<typeof setTimeout> | undefined
  #taps = 0
  #lastTapTime = 0
  #pressing = false

  protected clearCallback(): void {
    this.onLongPress = undefined
  }

  protected notify(): void {
    this.onLongPress?.(this)
  }

  protected override started(): void {
    if (performance.now() - this.#lastTapTime > multiTapInterval) this.#taps = 0
    this.#pressing = this.#taps >= this.numberOfTapsRequired
  }

  protected override stopped(): void {
    if (this.#timer !== undefined) clearTimeout(this.#timer)
    this.#timer = undefined
  }

  #recognize(): void {
    this.#timer = undefined
    if (this.state !== GestureRecognizerState.Possible) return
    if (this.session?.claim(this) === false) return
    this.session?.capture(this)
    this.setState(GestureRecognizerState.Began)
  }

  pointerDown(): void {
    if (this.numberOfTouches > this.numberOfTouchesRequired) {
      if (this.state === GestureRecognizerState.Possible) this.fail()
      return
    }
    if (this.#pressing === false || this.numberOfTouches !== this.numberOfTouchesRequired) return
    if (this.state !== GestureRecognizerState.Possible || this.#timer !== undefined) return
    const delay = Math.max(0, this.minimumPressDuration * 1000)
    if (delay === 0) this.#recognize()
    else this.#timer = setTimeout(() => this.#recognize(), delay)
  }

  pointerMove(pointer: PointerSample): void {
    const state = this.state
    if (state === GestureRecognizerState.Began || state === GestureRecognizerState.Changed) {
      this.setState(GestureRecognizerState.Changed)
      return
    }
    const start = this.session?.startPointers.get(pointer.id)
    if (state === GestureRecognizerState.Possible && start !== undefined && distance(start, pointer) > this.allowableMovement) {
      this.fail()
    }
  }

  pointerUp(): void {
    const state = this.state
    if (state === GestureRecognizerState.Began || state === GestureRecognizerState.Changed) {
      this.setState(GestureRecognizerState.Ended)
      return
    }
    if (state === GestureRecognizerState.Possible) {
      if (this.#pressing === false) {
        this.#taps++
        this.#lastTapTime = performance.now()
      }
      this.fail()
    }
  }

  override keyDown(): void {
    if (this.state === GestureRecognizerState.Began || this.state === GestureRecognizerState.Changed) return
    this.setState(GestureRecognizerState.Began)
  }

  override keyUp(): void {
    if (this.state !== GestureRecognizerState.Began && this.state !== GestureRecognizerState.Changed) return
    this.setState(GestureRecognizerState.Ended)
    queueMicrotask(() => {
      if (this.session === undefined) this.setState(GestureRecognizerState.Possible)
    })
  }
}

interface MotionSample {
  x: number
  y: number
  time: number
}

export class PanGestureRecognizer extends WebGestureRecognizer implements PanSpec {
  maximumNumberOfTouches = Number.MAX_SAFE_INTEGER
  minimumNumberOfTouches = 1
  onPan?: (recognizer: PanSpec) => void
  readonly handlesPanning = true
  readonly activatesWithKeyboard = false
  #translation: Point = { x: 0, y: 0 }
  #samples: MotionSample[] = []

  protected clearCallback(): void {
    this.onPan = undefined
  }

  protected notify(): void {
    this.onPan?.(this)
  }

  protected override started(): void {
    this.#translation = { x: 0, y: 0 }
    this.#samples = []
  }

  translation(_inParent: View): Point {
    return { x: this.#translation.x, y: this.#translation.y }
  }

  velocity(_inParent: View): Point {
    const samples = this.#samples
    const last = samples.at(-1)
    if (last === undefined || performance.now() - last.time > 100) return { x: 0, y: 0 }
    let first = last
    for (const sample of samples) {
      if (last.time - sample.time <= 100) {
        first = sample
        break
      }
    }
    const elapsed = (last.time - first.time) / 1000
    if (elapsed <= 0) return { x: 0, y: 0 }
    return { x: (last.x - first.x) / elapsed, y: (last.y - first.y) / elapsed }
  }

  #record(time: number): void {
    this.#samples.push({ x: this.#translation.x, y: this.#translation.y, time: time })
    while (this.#samples.length > 2 && time - (this.#samples[0]?.time ?? time) > 200) this.#samples.shift()
  }

  pointerDown(): void {
    if (this.numberOfTouches > this.maximumNumberOfTouches && this.state === GestureRecognizerState.Possible) this.fail()
  }

  pointerMove(pointer: PointerSample, previous: PointerSample): void {
    const count = Math.max(1, this.numberOfTouches)
    this.#translation = {
      x: this.#translation.x + (pointer.x - previous.x) / count,
      y: this.#translation.y + (pointer.y - previous.y) / count,
    }
    this.#record(pointer.time)
    const state = this.state
    if (state === GestureRecognizerState.Began || state === GestureRecognizerState.Changed) {
      this.setState(GestureRecognizerState.Changed)
      return
    }
    if (state !== GestureRecognizerState.Possible) return
    const touches = this.numberOfTouches
    if (touches < this.minimumNumberOfTouches || touches > this.maximumNumberOfTouches) return
    if (Math.hypot(this.#translation.x, this.#translation.y) < panSlop) return
    if (this.session?.claim(this) === false) return
    this.session?.capture(this)
    this.setState(GestureRecognizerState.Began)
  }

  pointerUp(): void {
    const state = this.state
    const remaining = this.numberOfTouches - 1
    if (state === GestureRecognizerState.Began || state === GestureRecognizerState.Changed) {
      if (remaining >= this.minimumNumberOfTouches) return
      this.setState(GestureRecognizerState.Ended)
      return
    }
    if (state === GestureRecognizerState.Possible && remaining === 0) this.fail()
  }
}
