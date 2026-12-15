import { createRef } from 'react'
import { render } from 'nitro-ui-harness'
import { View, type ViewRef } from 'nitro-ui-renderer'

const boxCount = 64

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => { resolve() })
  })
}

/** Mounts the boxes that the animator scenarios fade and returns their native views. */
export async function mountAnimatedBoxes(): Promise<ViewRef[]> {
  const boxes = Array.from({ length: boxCount }, (_, index) => ({ key: index, view: createRef<ViewRef>() }))
  await render(
    <View layout={{ width: 256, flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 4 }}>
      {boxes.map((box) => (
        <View key={box.key} ref={box.view} layout={{ width: 24, height: 24 }} style={{ background: '#0090ff' }} />
      ))}
    </View>
  )
  await nextFrame()
  return boxes.map((box) => {
    const view = box.view.current
    if (view === null) throw new Error(`Missing native box ${box.key}`)
    return view
  })
}
