import { createRef } from 'react'
import { describe, expect, fn, it, render, waitFor } from 'nitro-ui-harness'
import { AnimationCurve, View, type AnimationOptions, type ViewRef } from 'nitro-ui-renderer'

// `animate` takes a repeat count and whether every second play runs backwards. iOS plays its UIViewPropertyAnimator
// again at the end of each play, Android repeats its ValueAnimator. Like UIKit, the views end at the
// values the changes set, also after a play that ran backwards.

async function renderBox() {
  const box = createRef<ViewRef>()
  await render(
    <View layout={{ width: 300, height: 40 }}>
      <View ref={box} layout={{ width: 40, height: 40 }} />
    </View>
  )
  const view = box.current
  if (view === null) throw new Error('The box did not mount.')
  return view
}

function slide(view: ViewRef, duration: number, options: AnimationOptions) {
  return view.animate(duration, AnimationCurve.Linear, () => {
    view.setTranslation(100, 0, 0)
  }, options)
}

function wait(milliseconds: number) {
  return new Promise<void>((resolve) => setTimeout(() => resolve(), milliseconds))
}

describe('animate options', () => {
  it('plays the animation repeatCount times', async () => {
    const view = await renderBox()
    const completion = fn()
    const animator = slide(view, 0.1, { repeatCount: 3 })
    animator.addCompletion(completion)
    const start = Date.now()
    animator.startAnimation()
    await waitFor(() => expect(completion).toHaveBeenCalledWith(true), { timeout: 3000 })
    expect(Date.now() - start).toBeGreaterThanOrEqual(250)
    expect(view.translation.x).toBe(100)
  })

  it('plays every second play backwards and ends at the end values', async () => {
    const view = await renderBox()
    const origin = view.getFrameInWindow().x
    const completion = fn()
    const animator = slide(view, 0.4, { repeatCount: 2, autoreverses: true })
    animator.addCompletion(completion)
    animator.startAnimation()
    // Three quarters into the second play. Played forwards again, the box would be near the end.
    await wait(700)
    expect(completion).not.toHaveBeenCalled()
    expect(view.getFrameInWindow().x - origin).toBeLessThan(50)
    await waitFor(() => expect(completion).toHaveBeenCalledWith(true), { timeout: 3000 })
    expect(view.translation.x).toBe(100)
    expect(view.getFrameInWindow().x - origin).toBeCloseTo(100, 0)
  })

  it('repeats Infinity times until it is stopped', async () => {
    const view = await renderBox()
    const completion = fn()
    const animator = slide(view, 0.05, { repeatCount: Infinity, autoreverses: true })
    animator.addCompletion(completion)
    animator.startAnimation()
    await wait(400)
    expect(completion).not.toHaveBeenCalled()
    animator.stopAnimation()
    expect(completion).toHaveBeenCalledWith(false)
    expect(view.translation.x).toBe(100)
  })

  it('keeps a paused repeating animation paused until it is started again', async () => {
    const view = await renderBox()
    const completion = fn()
    const animator = slide(view, 0.1, { repeatCount: 2, autoreverses: true })
    animator.addCompletion(completion)
    animator.startAnimation()
    await wait(50)
    animator.pauseAnimation()
    await wait(400)
    expect(completion).not.toHaveBeenCalled()
    animator.startAnimation()
    await waitFor(() => expect(completion).toHaveBeenCalledWith(true), { timeout: 3000 })
    expect(view.translation.x).toBe(100)
  })

  it('rejects a repeat count that is not a whole number from 1 to 2147483647', async () => {
    const view = await renderBox()
    for (const repeatCount of [0, -1, 1.5, 2 ** 31, Number.NaN, -Infinity]) {
      expect(() => slide(view, 0.1, { repeatCount: repeatCount })).toThrow('from 1 to 2147483647')
    }
    expect(() => slide(view, 0.1, { repeatCount: 2 ** 31 - 1 }).stopAnimation(true)).not.toThrow()
  })
})
