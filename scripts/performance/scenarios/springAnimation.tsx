import { createRef } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { View, type ViewRef } from 'nitro-ui-renderer'

const duration = 0.4
const damping = 0.8
const distance = 120

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => { resolve() })
  })
}

export async function prepareSpringAnimation() {
  const boxes = Array.from({ length: 48 }, () => createRef<ViewRef>())
  await render(
    <View>
      {boxes.map((box, index) => (
        <View key={index} ref={box} layout={{ width: 24, height: 8 }} style={{ background: '#007aff' }} />
      ))}
    </View>,
  )
  await nextFrame()
  const views = boxes.map((box, index) => {
    const view = box.current
    if (view === null) throw new Error(`Missing native view for box ${index}`)
    return view
  })

  return {
    async run() {
      // The measured window covers the springs' full duration, so time a spring keeps running past it is counted.
      const start = performance.now()
      for (const view of views) {
        view.animateSpring(duration, damping, () => { view.setTranslation(distance, 0, 0) }).startAnimation()
      }
      while (performance.now() - start < duration * 1000) await nextFrame()
    },
    async verify() {
      await nextFrame()
      await nextFrame()
      for (const view of views) {
        expect(view.translation.x).toBe(distance)
        expect(view.getFrame().width).toBe(24)
      }
    },
  }
}
