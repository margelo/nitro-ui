// A loader keeps the bytes it loaded. When other images push its decoded image out of the
// shared memory cache, it decodes those bytes again instead of calling `load` again.
import { describe, expect, it } from 'nitro-ui-harness'
import { ImageFactory, ImageLoader } from 'nitro-ui-renderer/hybrids'

/** JPEG bytes of a white square, which the loader decodes like a downloaded photo. */
function createJpeg(size: number) {
  const image = ImageFactory.loadFromRawPixelData({
    buffer: new Uint8Array(size * size * 4).fill(255).buffer,
    width: size,
    height: size,
    pixelFormat: 'BGRA',
  })
  return image.toEncodedImageData('jpg').buffer
}

function createCountingLoader(size: number) {
  const bytes = createJpeg(size)
  const counter = { requests: 0 }
  const loader = new ImageLoader(async () => {
    counter.requests++
    return bytes
  })
  return { counter: counter, loader: loader }
}

describe('Image loader cache', () => {
  it('decodes its bytes again after other images push its image out', async () => {
    const photo = createCountingLoader(64)
    await photo.loader.loadImage()

    // Four 2048 × 2048 images take about 67 MB once decoded, more than two screens of pixels.
    for (let index = 0; index < 4; index++) {
      await createCountingLoader(2048).loader.loadImage()
    }

    const image = await photo.loader.loadImage()
    expect(image.width).toBe(64)
    expect(photo.counter.requests).toBe(1)
  }, 20000)
})
