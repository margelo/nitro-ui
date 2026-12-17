import { expect } from 'nitro-ui-harness'
import { AnimationCurve } from 'nitro-ui-renderer'
import { mountAnimatedBoxes } from './animatedBoxes'

export async function prepareAnimatorCompletion() {
  const views = await mountAnimatedBoxes()
  const results: boolean[] = []
  let completions = false

  return {
    // Each box starts a long fade with a completion and stops it, which applies the end value and calls the completion.
    run() {
      for (const view of views) {
        const animator = view.animate(10, AnimationCurve.Linear, () => {
          view.opacity = 0.5
        })
        // A baseline revision without addCompletion still creates, starts and stops each animator.
        if ('addCompletion' in animator) {
          completions = true
          animator.addCompletion((finished) => {
            results.push(finished)
          })
        }
        animator.startAnimation()
        animator.stopAnimation()
      }
    },
    verify() {
      if (completions) expect(results).toEqual(views.map(() => false))
      for (const view of views) expect(view.opacity).toBeCloseTo(0.5)
    },
  }
}
