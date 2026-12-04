import { HybridObject, reportUIError } from 'nitro-ui-web'
import { AnimationCurve } from '../src/specs/Animations/AnimationCurve'
import type { Animator } from '../src/specs/Animations/Animator.nitro'

/** CSS properties that `View.animate` interpolates, with the value an unset inline style resolves to. */
const animatableDefaults = {
  'opacity': '1',
  'transform': 'none',
  'background-color': 'transparent',
  'border-color': 'transparent',
  'border-width': '0px',
  'border-top-left-radius': '0px',
  'border-top-right-radius': '0px',
  'border-bottom-left-radius': '0px',
  'border-bottom-right-radius': '0px',
  'box-shadow': 'none',
  'filter': 'none',
} as const

export type AnimatableProperty = keyof typeof animatableDefaults

class Recording {
  readonly #before = new Map<HTMLElement, Map<AnimatableProperty, string>>()

  capture(target: HTMLElement, property: AnimatableProperty) {
    let properties = this.#before.get(target)
    if (properties === undefined) {
      properties = new Map()
      this.#before.set(target, properties)
    }
    if (properties.has(property)) return
    properties.set(property, currentValue(target, property))
  }

  changes() {
    const changes: { target: HTMLElement; property: AnimatableProperty; from: string; to: string }[] = []
    for (const [target, properties] of this.#before) {
      for (const [property, from] of properties) {
        const to = target.style.getPropertyValue(property) || animatableDefaults[property]
        if (from !== to) changes.push({ target: target, property: property, from: from, to: to })
      }
    }
    return changes
  }
}

let recording: Recording | undefined

/** What the property shows now. A running animation's presentation value wins over the inline target. */
function currentValue(target: HTMLElement, property: AnimatableProperty) {
  if (target.getAnimations().length > 0) return getComputedStyle(target).getPropertyValue(property)
  return target.style.getPropertyValue(property) || animatableDefaults[property]
}

/** Sets an animatable style. Inside an `animate` callback, the change becomes part of that animation. */
export function setAnimatableStyle(target: HTMLElement, property: AnimatableProperty, value: string | undefined): void {
  recording?.capture(target, property)
  if (value === undefined) {
    target.style.removeProperty(property)
  } else {
    target.style.setProperty(property, value)
  }
}

function camelCase(property: string) {
  return property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

const curveEasing = {
  [AnimationCurve.Linear]: 'linear',
  [AnimationCurve.EaseIn]: 'cubic-bezier(0.42, 0, 1, 1)',
  [AnimationCurve.EaseOut]: 'cubic-bezier(0, 0, 0.58, 1)',
  [AnimationCurve.EaseInOut]: 'cubic-bezier(0.42, 0, 0.58, 1)',
} as const

export function curveTimingFunction(curve: AnimationCurve): string {
  return curveEasing[curve]
}

/**
 * Samples a unit spring that settles within the duration as a CSS `linear()` easing.
 * A damping ratio of 1 or more settles without overshoot, like `UIViewPropertyAnimator`.
 */
export function springTimingFunction(dampingRatio: number): string {
  const damping = Math.min(Math.max(dampingRatio, 0.05), 1)
  // Natural frequency that decays the envelope to 0.1% by the end of the duration.
  const omega = damping < 1 ? Math.log(1000) / damping : 9.2
  const samples: string[] = []
  const count = 64
  for (let step = 0; step <= count; step += 1) {
    const time = step / count
    let value: number
    if (damping < 1) {
      const damped = omega * Math.sqrt(1 - damping * damping)
      const envelope = Math.exp(-damping * omega * time)
      value = 1 - envelope * (Math.cos(damped * time) + (damping * omega / damped) * Math.sin(damped * time))
    } else {
      value = 1 - (1 + omega * time) * Math.exp(-omega * time)
    }
    samples.push(step === count ? '1' : value.toFixed(4))
  }
  return `linear(${samples.join(', ')})`
}

type AnimatorState = 'inactive' | 'running' | 'paused' | 'stopped'

/** A `UIViewPropertyAnimator`-like animation of the styles changed by its callback. */
export class WebAnimator extends HybridObject implements Animator {
  readonly #duration: number
  readonly #easing: string
  #callback: (() => void) | undefined
  #animations: Animation[] = []
  #state: AnimatorState = 'inactive'

  constructor(duration: number, easing: string, callback: () => void) {
    super()
    if (Number.isFinite(duration) === false || duration < 0) {
      throw new RangeError(`Invalid animation duration ${duration}: expected a finite, non-negative number of seconds.`)
    }
    this.#duration = duration
    this.#easing = easing
    this.#callback = callback
  }

  startAnimation(afterDelay?: number) {
    if (this.#state === 'paused') {
      for (const animation of this.#animations) animation.play()
      this.#state = 'running'
      return
    }
    if (this.#state !== 'inactive') return
    this.#run(afterDelay ?? 0)
    this.#state = 'running'
  }

  pauseAnimation() {
    if (this.#state === 'inactive') this.#run(0)
    if (this.#state === 'stopped') return
    for (const animation of this.#animations) animation.pause()
    this.#state = 'paused'
  }

  stopAnimation(withoutFinishing?: boolean) {
    for (const animation of this.#animations) {
      if (withoutFinishing === true) {
        // Keeps what's on screen now as the new value.
        animation.commitStyles()
        animation.cancel()
      } else {
        animation.finish()
      }
    }
    this.#animations = []
    this.#state = 'stopped'
  }

  override dispose() {
    this.#callback = undefined
  }

  #run(delay: number) {
    const callback = this.#callback
    this.#callback = undefined
    if (callback === undefined) return
    const previous = recording
    const current = new Recording()
    recording = current
    try {
      callback()
    } catch (error) {
      reportUIError(error)
    } finally {
      recording = previous
    }
    const options: KeyframeAnimationOptions = {
      duration: this.#duration * 1000,
      delay: delay * 1000,
      easing: this.#easing,
      fill: 'backwards',
    }
    this.#animations = current.changes().map((change) => {
      const keyframes: PropertyIndexedKeyframes = { [camelCase(change.property)]: [change.from, change.to] }
      const animation = change.target.animate(keyframes, options)
      animation.addEventListener('finish', () => {
        this.#animations = this.#animations.filter((candidate) => candidate !== animation)
        if (this.#animations.length === 0 && this.#state === 'running') this.#state = 'stopped'
      })
      return animation
    })
  }
}
