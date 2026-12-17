import { createRef } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { View, type ViewRef } from 'nitro-ui-renderer'

const cellCount = 512
const cellSize = 8
// A cell and the three wrappers inside it.
const viewsPerCell = 4

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => { resolve() })
  })
}

/**
 * Mounts and draws a screen of 2,048 views that only lay out their children, with no color, border or corner
 * radius. The host reads the memory of the process while they are shown.
 */
export async function prepareLayoutViewMount(verifyNative: (viewCount: number) => Promise<void>) {
  const tree = await render(null)
  const cells = Array.from({ length: cellCount }, (_, index) => ({ key: index, inner: createRef<ViewRef>() }))
  const fixture = (
    <View layout={{ width: 256, flexDirection: 'row', flexWrap: 'wrap' }}>
      {cells.map((cell) => (
        <View key={cell.key} layout={{ width: cellSize, height: cellSize }}>
          <View layout={{ flex: 1 }}>
            <View layout={{ flex: 1 }}>
              <View ref={cell.inner} layout={{ flex: 1 }} />
            </View>
          </View>
        </View>
      ))}
    </View>
  )
  await nextFrame()

  return {
    async run() {
      await tree.rerender(fixture)
      await nextFrame()
      await nextFrame()
    },
    async verify() {
      for (const cell of cells) {
        const view = cell.inner.current
        if (view === null || view.parent === undefined) throw new Error(`Missing native layout view ${cell.key}`)
        const frame = view.getFrame()
        expect(frame.width).toBe(cellSize)
        expect(frame.height).toBe(cellSize)
      }
      await verifyNative(cellCount * viewsPerCell)
    },
  }
}
