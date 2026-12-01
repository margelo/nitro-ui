import { WebHybridObject } from 'react-nitro-core/web'
import { AnimationCurve } from '../../specs/Animations/AnimationCurve'
import type { Animator as AnimatorSpec } from '../../specs/Animations/Animator.nitro'
import { reportCallbackError } from '../gestures/GestureRecognizer'

const animatable = /^(opacity|translate|scale|rotate|transform|color|filter|box-shadow|background-color|background-position|background-size|width|height|(min|max)-(width|height)|top|right|bottom|left|inset|(margin|padding)(-(top|right|bottom|left))?|border(-(top|right|bottom|left))?-(color|width)|border-(top|bottom)-(left|right)-radius|flex-(grow|shrink|basis)|(row|column)-gap|font-size|line-height|letter-spacing|outline-(color|width|offset)|clip-path|mask-position|mask-size)$/
const dimension = /^(width|height|(min|max)-(width|height)|flex-basis|top|right|bottom|left)$/

/** Custom properties that drive a style property through the style sheet, as Text's height limits do. */
const drivenProperties = new Map([['--rn-max-height', 'max-height'], ['--rn-text-max-height', 'max-height']])

function animatedProperty(name: string): string | undefined {
  const property = drivenProperties.get(name) ?? name
  return animatable.test(property) ? property : undefined
}

const running = new WeakMap<Element, Map<string, Animation>>()

/** Dispatched on elements whose styles start animating, so mirrors of their rendering can follow. */
export const animationStartEvent = 'reactnitroanimationstart'

function styleMap(text: string): Map<string, string> {
  const scratch = document.createElement('div').style
  scratch.cssText = text
  const map = new Map<string, string>()
  for (const name of Array.from({ length: scratch.length }, (_, index) => scratch.item(index))) map.set(name, scratch.getPropertyValue(name))
  return map
}

function camelCase(property: string): string {
  return property.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

export interface AnimationTiming {
  /** Milliseconds. */
  duration: number
  easing: string
}

const curves: Record<AnimationCurve, string> = {
  [AnimationCurve.Linear]: 'linear',
  [AnimationCurve.EaseIn]: 'ease-in',
  [AnimationCurve.EaseOut]: 'ease-out',
  [AnimationCurve.EaseInOut]: 'ease-in-out',
}

export function curveEasing(curve: AnimationCurve): string {
  return curves[curve] ?? 'ease-in-out'
}

const springCache = new Map<number, string>()
let supportsLinearEasing: boolean | undefined

/** Samples a damped spring that settles by the end of the animation, like UIKit's duration-based springs. */
export function springEasing(dampingRatio: number): string {
  supportsLinearEasing ??= typeof CSS !== 'undefined' && CSS.supports('animation-timing-function', 'linear(0, 1)')
  if (supportsLinearEasing === false) return 'cubic-bezier(0.2, 0.9, 0.25, 1)'
  const zeta = Math.min(1, Math.max(0.05, Number.isFinite(dampingRatio) ? dampingRatio : 1))
  const cached = springCache.get(zeta)
  if (cached !== undefined) return cached
  const omega = Math.min(40, 6.9 / zeta)
  const samples: string[] = []
  const count = 100
  for (let index = 0; index <= count; index++) {
    const t = index / count
    let value: number
    if (zeta >= 1) {
      value = 1 - Math.exp(-omega * t) * (1 + omega * t)
    } else {
      const damped = omega * Math.sqrt(1 - zeta * zeta)
      value = 1 - Math.exp(-zeta * omega * t) * (Math.cos(damped * t) + (zeta * omega / damped) * Math.sin(damped * t))
    }
    samples.push(index === count ? '1' : value.toFixed(4))
  }
  const easing = `linear(${samples.join(', ')})`
  if (springCache.size > 64) springCache.clear()
  springCache.set(zeta, easing)
  return easing
}

/** Runs `changes` and animates every inline style it changed, the way a UIKit animation block animates view properties. */
export function animateChanges(changes: () => void, timing: AnimationTiming, delay: number, paused: boolean): Animation[] {
  const observer = new MutationObserver(() => {})
  observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['style'], attributeOldValue: true })
  try {
    changes()
  } catch (error) {
    reportCallbackError(error)
  }
  const records = observer.takeRecords()
  observer.disconnect()

  const previousStyles = new Map<HTMLElement, string>()
  for (const record of records) {
    const target = record.target
    if (target instanceof HTMLElement && previousStyles.has(target) === false) previousStyles.set(target, record.oldValue ?? '')
  }

  const animations: Animation[] = []
  for (const [element, previousText] of previousStyles) {
    if (element.isConnected === false) continue
    const nextText = element.getAttribute('style') ?? ''
    if (previousText === nextText) continue
    const before = styleMap(previousText)
    const after = styleMap(nextText)
    const changed = new Set<string>()
    for (const [name, value] of after) {
      const property = before.get(name) === value ? undefined : animatedProperty(name)
      if (property !== undefined) changed.add(property)
    }
    for (const name of before.keys()) {
      const property = after.has(name) ? undefined : animatedProperty(name)
      if (property !== undefined) changed.add(property)
    }
    if (changed.size === 0) continue

    const active = running.get(element)
    const computed = getComputedStyle(element)
    const from = new Map<string, string>()
    const needsPrevious: string[] = []
    for (const name of changed) {
      const animation = active?.get(name)
      if (animation !== undefined && animation.playState !== 'finished' && animation.playState !== 'idle') {
        from.set(name, computed.getPropertyValue(name))
      } else {
        const value = before.get(name) ?? ''
        if (value === '' || value === 'auto' || dimension.test(name)) needsPrevious.push(name)
        else from.set(name, value)
      }
    }
    for (const name of changed) active?.get(name)?.cancel()
    if (needsPrevious.length > 0) {
      element.style.cssText = previousText
      const previousComputed = getComputedStyle(element)
      for (const name of needsPrevious) from.set(name, previousComputed.getPropertyValue(name))
      element.style.cssText = nextText
    }

    const nextComputed = getComputedStyle(element)
    let map = running.get(element)
    if (map === undefined) {
      map = new Map()
      running.set(element, map)
    }
    for (const name of changed) {
      const start = from.get(name)
      const declared = after.get(name) ?? ''
      const end = declared === '' || declared === 'auto' || dimension.test(name) ? nextComputed.getPropertyValue(name) : declared
      if (start === undefined || start === end) continue
      const property = camelCase(name)
      if (typeof element.animate !== 'function') continue
      const animation = element.animate([{ [property]: start }, { [property]: end }], {
        duration: timing.duration,
        easing: timing.easing,
        delay: delay,
        fill: delay > 0 ? 'backwards' : 'auto',
      })
      if (paused) animation.pause()
      map.set(name, animation)
      const owner = map
      const release = () => {
        if (owner.get(name) === animation) owner.delete(name)
      }
      animation.addEventListener('finish', release)
      animation.addEventListener('cancel', release)
      animations.push(animation)
    }
    element.dispatchEvent(new Event(animationStartEvent, { bubbles: true }))
  }
  return animations
}

type AnimatorState = 'inactive' | 'running' | 'paused' | 'stopped'

export class WebAnimator extends WebHybridObject implements AnimatorSpec {
  #state: AnimatorState = 'inactive'
  #animations: Animation[] = []
  readonly #timing: AnimationTiming
  readonly #changes: () => void

  constructor(timing: AnimationTiming, changes: () => void) {
    super()
    this.#timing = timing
    this.#changes = changes
  }

  startAnimation(afterDelay?: number): void {
    if (this.#state === 'paused') {
      this.#state = 'running'
      for (const animation of this.#animations) animation.play()
      return
    }
    if (this.#state !== 'inactive') return
    this.#state = 'running'
    this.#animations = animateChanges(this.#changes, this.#timing, Math.max(0, (afterDelay ?? 0) * 1000), false)
  }

  pauseAnimation(): void {
    if (this.#state === 'inactive') {
      this.#state = 'paused'
      this.#animations = animateChanges(this.#changes, this.#timing, 0, true)
      return
    }
    if (this.#state !== 'running') return
    this.#state = 'paused'
    for (const animation of this.#animations) animation.pause()
  }

  stopAnimation(_withoutFinishing?: boolean): void {
    if (this.#state === 'stopped') return
    this.#state = 'stopped'
    for (const animation of this.#animations) {
      if (animation.playState === 'running' || animation.playState === 'paused') {
        try {
          animation.commitStyles()
        } catch {
          // The element is no longer rendered.
        }
        animation.cancel()
      }
    }
    this.#animations = []
  }
}
