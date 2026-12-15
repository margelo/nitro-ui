import { expect } from 'nitro-ui-harness'
import { AnimationCurve, type Animator, type ViewRef } from 'nitro-ui-renderer'
import { mountAnimatedBoxes } from './animatedBoxes'

// A baseline revision whose `animate` takes no options throws for the extra argument.
function acceptsOptions(view: ViewRef) {
  try {
    view.animate(1, AnimationCurve.Linear, () => {}, { repeatCount: 2 }).stopAnimation(true)
    return true
  } catch {
    return false
  }
}

export async function prepareAnimatorRepeat() {
  const views = await mountAnimatedBoxes()
  const repeats = views.every(acceptsOptions)

  return {
    // Each box starts a fade that repeats until it is stopped, and stops it, which applies the end value.
    run() {
      for (const view of views) {
        const fade = () => {
          view.opacity = 0.5
        }
        // A baseline revision without the options still creates, starts and stops each animator.
        const animator: Animator = repeats
          ? view.animate(10, AnimationCurve.Linear, fade, { repeatCount: Infinity, autoreverses: true })
          : view.animate(10, AnimationCurve.Linear, fade)
        animator.startAnimation()
        animator.stopAnimation()
      }
    },
    verify() {
      for (const view of views) expect(view.opacity).toBeCloseTo(0.5)
    },
  }
}
