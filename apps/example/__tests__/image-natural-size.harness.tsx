// The bundler reads the size of an imported image at build time, so its loader knows it before the image loads and
// an Image can fill in the dimensions its layout leaves open. They used to be 0. See margelo/nitro-ui#1372.
import { createRef } from 'react'
import { describe, expect, it, render } from 'nitro-ui-harness'
import { Image, View, type ImageProps, type ViewDefinitionMap } from 'nitro-ui-renderer'
import { ImageFactory, ImageLoader } from 'nitro-ui-renderer/hybrids'
import homeIcon from '../src/assets/icons/home.svg'
import landscape from '../src/assets/images/landscape.png'
import portrait from '../src/assets/images/portrait.jpeg'

type Layout = NonNullable<ImageProps['layout']>
type Source = ImageProps['image']

function neverLoads() {
  return new Promise<ArrayBuffer>(() => {})
}

/** Renders the image at the start of a 300 × 400 view, so that view does not stretch it. */
async function renderImage(source: Source, layout: Layout) {
  const view = createRef<ViewDefinitionMap['Image']['view']>()
  const element = (image: Source, imageLayout: Layout) => (
    <View layout={{ width: 300, height: 400, alignItems: 'flex-start' }}>
      <Image ref={view} image={image} layout={imageLayout} />
    </View>
  )
  const tree = await render(element(source, layout))
  return {
    update: (image: Source, imageLayout: Layout) => tree.rerender(element(image, imageLayout)),
    expectSize(width: number, height: number) {
      if (view.current === null) throw new Error('The image is not mounted')
      const frame = view.current.getFrame()
      // The layout engine rounds frames to whole pixels.
      expect(Math.abs(frame.width - width)).toBeLessThanOrEqual(1)
      expect(Math.abs(frame.height - height)).toBeLessThanOrEqual(1)
    },
  }
}

describe('ImageLoader size', () => {
  it('is the size of an imported file in points', () => {
    expect([landscape.width, landscape.height]).toEqual([160, 100])
    expect([portrait.width, portrait.height]).toEqual([160, 240])
    expect([homeIcon.width, homeIcon.height]).toEqual([24, 24])
  })

  it('is the size passed to a custom loader, or undefined', () => {
    const known = new ImageLoader(neverLoads, { width: 30, height: 20.5 })
    expect([known.width, known.height]).toEqual([30, 20.5])
    const unknown = new ImageLoader(neverLoads)
    expect([unknown.width, unknown.height]).toEqual([undefined, undefined])
  })

  it('has to be complete, positive and finite', () => {
    const invalid = [{ width: 30 }, { height: 20 }, { width: 0, height: 20 }, { width: 30, height: -1 }, { width: NaN, height: 20 }, { width: 30, height: Infinity }]
    for (const size of invalid) {
      expect(() => new ImageLoader(neverLoads, size)).toThrow('both width and height')
    }
  })
})

describe('Image without a fixed size', () => {
  it('takes its height from the picture when the width is fixed', async () => {
    const image = await renderImage(landscape, { width: 200 })
    image.expectSize(200, 125)
  })

  it('takes its width from the picture when the height is fixed', async () => {
    const image = await renderImage(portrait, { height: 120 })
    image.expectSize(80, 120)
  })

  it('has the natural size when both dimensions are open', async () => {
    const image = await renderImage(landscape, {})
    image.expectSize(160, 100)
  })

  it('keeps the aspect ratio when it has less space than its natural size', async () => {
    const image = await renderImage(landscape, { maxWidth: 80 })
    image.expectSize(80, 50)
  })

  it('adds its padding around the picture', async () => {
    const image = await renderImage(landscape, { padding: 10 })
    image.expectSize(180, 120)
  })

  it('has its size before the picture loads', async () => {
    const image = await renderImage(new ImageLoader(neverLoads, { width: 100, height: 300 }), { width: 50 })
    image.expectSize(50, 150)
  })

  it('uses the size of an image that is already loaded', async () => {
    const loaded = ImageFactory.loadFromRawPixelData({
      buffer: new Uint8Array(40 * 20 * 4).fill(255).buffer,
      width: 40,
      height: 20,
      pixelFormat: 'BGRA',
    })
    const image = await renderImage(loaded, {})
    image.expectSize(loaded.width, loaded.height)
  })

  it('follows a new picture, and one without a size', async () => {
    const image = await renderImage(landscape, { width: 120 })
    image.expectSize(120, 75)
    await image.update(portrait, { width: 120 })
    image.expectSize(120, 180)
    await image.update(new ImageLoader(neverLoads), { width: 120 })
    image.expectSize(120, 0)
    await image.update(undefined, { width: 120 })
    image.expectSize(120, 0)
    await image.update(landscape, { width: 120 })
    image.expectSize(120, 75)
  })

  it('uses the current picture after its frame was fixed', async () => {
    const image = await renderImage(landscape, { width: 120, height: 40 })
    image.expectSize(120, 40)
    await image.update(portrait, { width: 120, height: 40 })
    image.expectSize(120, 40)
    await image.update(portrait, { width: 120 })
    image.expectSize(120, 180)
  })
})
