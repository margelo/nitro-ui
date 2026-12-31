import { describe, expect, it } from 'nitro-ui-harness'
import { ImageFactory, ImageLoader } from 'nitro-ui-renderer/hybrids'

function createRaw(width: number, height: number) {
  return ImageFactory.loadFromRawPixelData({
    buffer: new Uint8Array(width * height * 4).fill(200).buffer,
    width: width,
    height: height,
    pixelFormat: 'BGRA',
  })
}

async function probe(label: string, width: number, height: number, asImage: boolean) {
  const raw = createRaw(width, height)
  const bytes = asImage ? undefined : raw.toEncodedImageData('jpg').buffer
  let requests = 0
  const loader = new ImageLoader(async () => {
    requests++
    return asImage ? raw : bytes!
  })
  const t0 = performance.now()
  const first = await loader.loadImage()
  const t1 = performance.now()
  const second = await loader.loadImage()
  const t2 = performance.now()
  const third = await loader.loadImage()
  const t3 = performance.now()
  const same12 = first.equals(second)
  const same23 = second.equals(third)
  console.log(`RESULT ${label} size=${third.width}x${third.height} requests=${requests} same_first_second=${same12} same_second_third=${same23} ms_first=${(t1 - t0).toFixed(1)} ms_second=${(t2 - t1).toFixed(1)} ms_third=${(t3 - t2).toFixed(1)}`)
  return { requests: requests, same12: same12, same23: same23, width: third.width, height: third.height }
}

describe('review oversized decoded image', () => {
  it('control_64 is kept', async () => {
    const r = await probe('control_64', 64, 64, false)
    expect(r.width).toBe(64)
    expect(r.requests).toBe(1)
    expect(r.same12).toBe(true)
    expect(r.same23).toBe(true)
  }, 60000)

  it('oversized_kept: a 3000px encoded image is not decoded again', async () => {
    const r = await probe('oversized_3000_encoded', 3000, 3000, false)
    expect(r.width).toBe(3000)
    expect(r.requests).toBe(1)
    expect(r.same12).toBe(true)
    expect(r.same23).toBe(true)
  }, 60000)

  it('image_source_kept: a 3000px Image loader calls load once', async () => {
    const r = await probe('image_source_3000', 3000, 3000, true)
    expect(r.width).toBe(3000)
    expect(r.requests).toBe(1)
  }, 60000)
})
