import { createRef } from 'react'
import { describe, expect, fn, it, render, waitFor } from 'nitro-ui-harness'
import { AnimationCurve, View, type Animator, type ViewRef } from 'nitro-ui-renderer'

// Animator.addCompletion runs each completion once: with `true` when the animation ran to the end, and with
// `false` when stopAnimation stopped it. Both platforms apply the end values when stopping without
// `withoutFinishing`, so iOS has to finish its stopped UIViewPropertyAnimator for the completions to run.

async function renderBox() {
  const box = createRef<ViewRef>()
  await render(<View ref={box} layout={{ width: 40, height: 40 }} />)
  const view = box.current
  if (view === null) throw new Error('The box did not mount.')
  return view
}

function fadeOut(view: ViewRef, duration: number): Animator {
  return view.animate(duration, AnimationCurve.Linear, () => {
    view.opacity = 0
  })
}

describe('Animator.addCompletion', () => {
  it('reports a timed animation that ran to the end', async () => {
    const view = await renderBox()
    const completion = fn()
    const animator = fadeOut(view, 0.05)
    animator.addCompletion(completion)
    animator.startAnimation()
    await waitFor(() => expect(completion).toHaveBeenCalledWith(true))
    expect(completion).toHaveBeenCalledTimes(1)
    expect(view.opacity).toBe(0)
  })

  it('reports a spring that came to rest', async () => {
    const view = await renderBox()
    const completion = fn()
    const animator = view.animateSpring(0.1, 1, () => {
      view.setTranslation(20, 0, 0)
    })
    animator.addCompletion(completion)
    animator.startAnimation()
    await waitFor(() => expect(completion).toHaveBeenCalledWith(true), { timeout: 3000 })
    expect(completion).toHaveBeenCalledTimes(1)
    expect(view.translation.x).toBeCloseTo(20)
  })

  it('reports a stopped animation and applies its end values', async () => {
    const view = await renderBox()
    const completion = fn()
    const animator = fadeOut(view, 10)
    animator.addCompletion(completion)
    animator.startAnimation()
    animator.stopAnimation()
    expect(completion).toHaveBeenCalledWith(false)
    expect(completion).toHaveBeenCalledTimes(1)
    expect(view.opacity).toBe(0)
  })

  it('reports an animation stopped without finishing', async () => {
    const view = await renderBox()
    const completion = fn()
    const animator = fadeOut(view, 10)
    animator.addCompletion(completion)
    animator.startAnimation()
    animator.stopAnimation(true)
    expect(completion).toHaveBeenCalledWith(false)
    expect(completion).toHaveBeenCalledTimes(1)
  })

  it('waits for a paused animation to resume and end', async () => {
    const view = await renderBox()
    const completion = fn()
    const animator = fadeOut(view, 0.1)
    animator.addCompletion(completion)
    animator.startAnimation()
    animator.pauseAnimation()
    await new Promise<void>((resolve) => setTimeout(() => resolve(), 300))
    expect(completion).not.toHaveBeenCalled()
    animator.startAnimation()
    await waitFor(() => expect(completion).toHaveBeenCalledWith(true))
    expect(completion).toHaveBeenCalledTimes(1)
  })

  it('runs every completion in the order they were added', async () => {
    const view = await renderBox()
    const calls: string[] = []
    const animator = fadeOut(view, 0.05)
    animator.addCompletion(() => calls.push('first'))
    animator.addCompletion(() => calls.push('second'))
    animator.startAnimation()
    await waitFor(() => expect(calls).toEqual(['first', 'second']))
  })

  it('calls a completion added after the end right away', async () => {
    const view = await renderBox()
    const animator = fadeOut(view, 10)
    animator.startAnimation()
    animator.stopAnimation()
    const late = fn()
    animator.addCompletion(late)
    expect(late).toHaveBeenCalledWith(false)
    animator.stopAnimation()
    expect(late).toHaveBeenCalledTimes(1)
  })
})
