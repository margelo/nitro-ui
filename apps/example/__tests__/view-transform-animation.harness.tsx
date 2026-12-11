import type { ComponentProps, RefAttributes } from 'react'
import { describe, expect, it, render } from 'nitro-ui-harness'
import { AnimationCurve, View } from 'nitro-ui-renderer'

// Translation, rotation and scale are parts of one transform. Changing several of them in one view.animate() call
// moves them together, from where each one starts, over the whole animation. getFrameInWindow() reads what is on
// screen, so sampling it halfway through shows whether a component jumped to its end value.

/** The native view a View ref receives. */
type ViewRef = ComponentProps<typeof View> extends RefAttributes<infer Native> ? Native : never

const size = 100
const duration = 2
/** About halfway through a linear animation of `duration` seconds. */
const halfway = 1000

function sleep(milliseconds: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, milliseconds))
}

async function renderBox() {
  const mounted: { view?: ViewRef } = {}
  await render(
    <View
      ref={(instance) => {
        if (instance !== null) mounted.view = instance
      }}
      layout={{ width: size, height: size, margin: 60 }}
      style={{ background: 0x2454bfff }}
    />,
  )
  const view = mounted.view
  if (view === undefined) throw new Error('The View did not mount.')
  return view
}

function centerX(view: ViewRef) {
  const frame = view.getFrameInWindow()
  return frame.x + frame.width / 2
}

/** Runs `changes` in a linear animation and resolves with the view's on-screen frame about halfway through. */
async function sampleHalfway(view: ViewRef, changes: () => void) {
  view.animate(duration, AnimationCurve.Linear, changes).startAnimation()
  await sleep(halfway)
  return view.getFrameInWindow()
}

/** The width of the box a square of `side` covers on screen when it is turned by `degrees`. */
function rotatedExtent(side: number, degrees: number) {
  const radians = (degrees * Math.PI) / 180
  return side * (Math.abs(Math.cos(radians)) + Math.abs(Math.sin(radians)))
}

describe('View transform animation', () => {
  it('moves a translation back while a rotation in the same animation turns back', async () => {
    const view = await renderBox()
    const restingCenter = centerX(view)
    view.setTranslation(120, 0, 0)
    view.setRotation(40)

    const frame = await sampleHalfway(view, () => {
      view.setTranslation(0, 0, 0)
      view.setRotation(0)
    })

    const offset = frame.x + frame.width / 2 - restingCenter
    expect(offset).toBeGreaterThan(30)
    expect(offset).toBeLessThan(90)
    expect(frame.width).toBeGreaterThan(rotatedExtent(size, 5))
    expect(frame.width).toBeLessThan(rotatedExtent(size, 35))
  })

  it('moves a translation set after a rotation in the same animation', async () => {
    const view = await renderBox()
    const restingCenter = centerX(view)
    view.setTranslation(120, 0, 0)
    view.setRotation(40)

    const frame = await sampleHalfway(view, () => {
      view.setRotation(0)
      view.setTranslation(0, 0, 0)
    })

    const offset = frame.x + frame.width / 2 - restingCenter
    expect(offset).toBeGreaterThan(30)
    expect(offset).toBeLessThan(90)
    expect(frame.width).toBeGreaterThan(rotatedExtent(size, 5))
  })

  it('moves a translation and a scale together', async () => {
    const view = await renderBox()
    const restingCenter = centerX(view)

    const frame = await sampleHalfway(view, () => {
      view.setTranslation(120, 0, 0)
      view.setScale(0.5, 0.5, 1)
    })

    const offset = frame.x + frame.width / 2 - restingCenter
    expect(offset).toBeGreaterThan(30)
    expect(offset).toBeLessThan(90)
    expect(frame.width).toBeGreaterThan(size * 0.6)
    expect(frame.width).toBeLessThan(size * 0.9)
  })

  it('scales a rotated view without stretching it', async () => {
    const view = await renderBox()
    view.setRotation(30)

    const frame = await sampleHalfway(view, () => {
      view.setScale(0.5, 0.5, 1)
    })

    // A turned square stays a square, so the box it covers stays square while it shrinks.
    expect(Math.abs(frame.width - frame.height)).toBeLessThan(2)
    expect(frame.width).toBeGreaterThan(rotatedExtent(size * 0.6, 30))
    expect(frame.width).toBeLessThan(rotatedExtent(size * 0.9, 30))
  })

  it('turns a scaled view without changing its scale', async () => {
    const view = await renderBox()
    view.setScale(0.5, 0.5, 1)

    const frame = await sampleHalfway(view, () => {
      view.setRotation(40)
    })

    expect(Math.abs(frame.width - frame.height)).toBeLessThan(2)
    expect(frame.width).toBeGreaterThan(rotatedExtent(size * 0.5, 10))
    expect(frame.width).toBeLessThan(rotatedExtent(size * 0.5, 35))
  })

  it('springs a translation back while a rotation in the same spring turns back', async () => {
    const view = await renderBox()
    const restingCenter = centerX(view)
    view.setTranslation(120, 0, 0)
    view.setRotation(40)

    // Critically damped, so the spring approaches its end without passing it.
    view.animateSpring(duration, 1, () => {
      view.setTranslation(0, 0, 0)
      view.setRotation(0)
    }).startAnimation()
    await sleep(150)
    const frame = view.getFrameInWindow()

    const offset = frame.x + frame.width / 2 - restingCenter
    expect(offset).toBeGreaterThan(30)
    expect(frame.width).toBeGreaterThan(rotatedExtent(size, 10))
  })

  it('ends at every value the animation set', async () => {
    const view = await renderBox()
    view.setTranslation(120, 0, 0)
    view.setRotation(40)

    view.animate(0.2, AnimationCurve.Linear, () => {
      view.setTranslation(0, 30, 0)
      view.setRotation(10)
      view.setScale(0.5, 0.5, 1)
    }).startAnimation()
    await sleep(600)

    expect(view.translation).toEqual({ x: 0, y: 30, z: 0 })
    expect(view.rotation).toBeCloseTo(10, 5)
    expect(view.scale.x).toBeCloseTo(0.5, 5)
    expect(view.scale.y).toBeCloseTo(0.5, 5)
  })
})
