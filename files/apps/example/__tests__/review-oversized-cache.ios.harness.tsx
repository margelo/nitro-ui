import { describe, expect, it } from 'nitro-ui-harness'
import { ImageFactory, ImageLoader } from 'nitro-ui-renderer/hybrids'

function createJpeg(width: number, height: number) {
  const image = ImageFactory.loadFromRawPixelData({
    buffer: new Uint8Array(width * height * 4).fill(200).buffer,
    width: width,
    height: height,
    pixelFormat: 'BGRA',
  })
  return image.toEncodedImageData('jpg').buffer
}

async function probe(label: string, width: number, height: number) {
  const bytes = createJpeg(width, height)
  let requests = 0
  const loader = new ImageLoader(async () => {
    requests++
    return bytes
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
  const line = `RESULT ${label} size=${first.width}x${first.height} requests=${requests} same_first_second=${same12} same_second_third=${same23} ms_first=${(t1 - t0).toFixed(1)} ms_second=${(t2 - t1).toFixed(1)} ms_third=${(t3 - t2).toFixed(1)}`
  console.log(line)
  return { line: line, same12: same12, same23: same23, requests: requests }
}

describe('review oversized decoded image', () => {
  it('control 64x64 returns the same image on a second loadImage', async () => {
    const r = await probe('control_64', 64, 64)
    expect(r.line + ' CHECK').toBe(r.line + (r.same12 && r.same23 ? ' CHECK' : ' MISMATCH'))
  }, 60000)

  it('oversized 3000x3000 returns the same image on a second loadImage', async () => {
    const r = await probe('oversized_3000', 3000, 3000)
    expect(r.line + ' CHECK').toBe(r.line + (r.same12 && r.same23 ? ' CHECK' : ' MISMATCH'))
  }, 60000)
})
