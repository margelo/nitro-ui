import { createRef } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { AnimationCurve, View, type Animator, type ViewRef } from 'nitro-ui-renderer'

const boxCount = 64

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => { resolve() })
  })
}

// A baseline revision whose `animate` takes no options throws for the extra argument.
function acceptsOptions(view: ViewRef) {
  try {
    view.animate(1, AnimationCurve.Linear, () => {}, { repeatCount: 2 }).stopAnimation(true)
    return true
  } catch {
    return false
  }
}

export async function prepareAnimatorCompletion() {
  const boxes = Array.from({ length: boxCount }, (_, index) => ({ key: index, view: createRef<ViewRef>() }))
  await render(
    <View layout={{ width: 256, flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 4 }}>
      {boxes.map((box) => (
        <View key={box.key} ref={box.view} layout={{ width: 24, height: 24 }} style={{ background: '#0090ff' }} />
      ))}
    </View>
  )
  await nextFrame()
  const views = boxes.map((box) => {
    const view = box.view.current
    if (view === null) throw new Error(`Missing native box ${box.key}`)
    return view
  })
  const results: boolean[] = []
  const repeats = views[0] !== undefined && acceptsOptions(views[0])
  let completions = false

  return {
    // Each box starts a long fade with a completion and stops it, which applies the end value and calls the completion.
    // Where `animate` takes options, the fade repeats until it is stopped.
    run() {
      for (const view of views) {
        const fade = () => {
          view.opacity = 0.5
        }
        const animator: Animator = repeats
          ? view.animate(10, AnimationCurve.Linear, fade, { repeatCount: Infinity, autoreverses: true })
          : view.animate(10, AnimationCurve.Linear, fade)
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
      if (completions) expect(results).toEqual(Array.from({ length: boxCount }, () => false))
      for (const view of views) expect(view.opacity).toBeCloseTo(0.5)
    },
  }
}
