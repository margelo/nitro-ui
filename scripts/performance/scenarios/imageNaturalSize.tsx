import { createRef } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { Image, View, type ViewDefinitionMap } from 'nitro-ui-renderer'
import { ImageFactory, ImageLoader } from 'nitro-ui-renderer/hybrids'

const keys = Array.from({ length: 192 }, (_, index) => index)
const updates = 16
const imageLayout = { width: 24 }
const landscape = { width: 48, height: 24 }
const portrait = { width: 24, height: 48 }

type Size = typeof landscape

function createPicture({ width, height }: Size) {
  return ImageFactory.loadFromRawPixelData({
    buffer: new Uint8Array(width * height * 4).fill(255).buffer,
    width: width,
    height: height,
    pixelFormat: 'BGRA',
  })
}

/**
 * Mounts 192 images that take their height from the picture, then swaps every picture for one with another aspect
 * ratio 16 times, so each update measures and lays out all images again. The pictures are already loaded, so the
 * window holds no decoding.
 */
export async function prepareImageNaturalSize() {
  // A revision without natural sizes ignores them in the loader too and leaves the open height at 0.
  const sized = new ImageLoader(async () => createPicture(landscape), landscape)
  const isSupported = sized.width !== undefined
  const views = keys.map(() => createRef<ViewDefinitionMap['Image']['view']>())
  function gallery(size: Size) {
    const picture = createPicture(size)
    return (
      <View layout={{ width: 288, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {keys.map((key) => <Image key={key} ref={views[key]} image={picture} layout={imageLayout} />)}
      </View>
    )
  }
  const landscapes = gallery(landscape)
  const portraits = gallery(portrait)
  function expectHeights(size: Size) {
    const height = isSupported ? imageLayout.width * size.height / size.width : 0
    for (const [key, view] of views.entries()) {
      if (view.current === null || view.current.parent === undefined) throw new Error(`Image ${key} is not mounted`)
      const frame = view.current.getFrame()
      expect(frame.width).toBeCloseTo(imageLayout.width, 0)
      expect(frame.height).toBeCloseTo(height, 0)
    }
  }
  const tree = await render(<View />)

  return {
    async run() {
      await tree.rerender(landscapes)
      for (let update = 1; update <= updates; update++) {
        await tree.rerender(update % 2 === 0 ? landscapes : portraits)
      }
    },
    async verify() {
      expectHeights(landscape)
      await tree.rerender(portraits)
      expectHeights(portrait)
    },
  }
}
