import { createRef } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { Image, View, type ViewDefinitionMap } from 'nitro-ui-renderer'
import { ImageLoader } from 'nitro-ui-renderer/hybrids'

const imageCount = 192
const updates = 16
const imageLayout = { width: 24 }
const landscape = { width: 48, height: 24 }
const portrait = { width: 24, height: 48 }

type Size = typeof landscape

// The images never load, so the window holds no decoding.
function createLoader(size: Size) {
  return new ImageLoader(() => new Promise<ArrayBuffer>(() => {}), size)
}

/**
 * Mounts 192 images that take their height from the picture, then swaps every picture for one with another aspect
 * ratio 16 times, so each update measures and lays out all images again.
 */
export async function prepareImageNaturalSize() {
  const rows = Array.from({ length: imageCount }, (_, index) => ({
    key: index,
    view: createRef<ViewDefinitionMap['Image']['view']>(),
    landscape: createLoader(landscape),
    portrait: createLoader(portrait),
  }))
  function gallery(orientation: 'landscape' | 'portrait') {
    return (
      <View layout={{ width: 288, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {rows.map((row) => <Image key={row.key} ref={row.view} image={row[orientation]} layout={imageLayout} />)}
      </View>
    )
  }
  function expectHeights(size: Size) {
    for (const row of rows) {
      const view = row.view.current
      if (view === null || view.parent === undefined) throw new Error(`Image ${row.key} is not mounted`)
      const frame = view.getFrame()
      // A revision without natural sizes ignores the loader's size and leaves the open height at 0.
      const isSupported = row.landscape.width !== undefined
      const height = isSupported ? imageLayout.width * size.height / size.width : 0
      expect(frame.width).toBeCloseTo(imageLayout.width, 0)
      expect(frame.height).toBeCloseTo(height, 0)
    }
  }
  const tree = await render(<View />)

  return {
    async run() {
      await tree.rerender(gallery('landscape'))
      for (let update = 1; update <= updates; update++) {
        await tree.rerender(gallery(update % 2 === 0 ? 'landscape' : 'portrait'))
      }
    },
    async verify() {
      expectHeights(landscape)
      await tree.rerender(gallery('portrait'))
      expectHeights(portrait)
    },
  }
}
