import { expect } from 'nitro-ui-harness'
import { ImageFactory, type Image } from 'nitro-ui-renderer/hybrids'

type Format = 'RGBA' | 'BGRA' | 'ARGB' | 'ABGR' | 'RGBX' | 'BGRX' | 'XRGB' | 'XBGR' | 'RGB' | 'BGR'

function sample(pixelFormat: Format, width: number, height: number) {
  const size = pixelFormat.length
  const pixels = new Uint8Array(width * height * size)
  pixels.fill(255)
  // Include edges, a wrap onto the second row, and the final vector tail.
  const positions = [0, width - 1, width, width * height - 1]
  for (const index of positions) {
    const start = index * size
    pixels[start + pixelFormat.indexOf('R')] = 7
    pixels[start + pixelFormat.indexOf('G')] = 42
    pixels[start + pixelFormat.indexOf('B')] = 93
    const alpha = pixelFormat.indexOf('A')
    if (alpha >= 0) pixels[start + alpha] = 128
    const unused = pixelFormat.indexOf('X')
    if (unused >= 0) pixels[start + unused] = 0
  }
  const input = { pixelFormat: pixelFormat, width: width, height: height, buffer: pixels.buffer }
  return {
    load() { return ImageFactory.loadFromRawPixelData(input) },
    check(image: Image) {
      const result = image.toRawPixelData()
      expect(result.width).toBe(width)
      expect(result.height).toBe(height)
      const bytes = new Uint8Array(result.buffer)
      for (const index of positions) {
        expect(bytes[index * 4]).toBe(7)
        expect(bytes[index * 4 + 1]).toBe(42)
        expect(bytes[index * 4 + 2]).toBe(93)
        expect(bytes[index * 4 + 3]).toBe(pixelFormat.includes('A') ? 128 : 255)
      }
    },
  }
}

export function prepareRawPixels(format: Format) {
  const source = sample(format, 768, 512)
  let last: Image | undefined
  return {
    run() {
      for (let index = 0; index < 6; index++) last = source.load()
    },
    verify() {
      if (last === undefined) throw new Error('No decoded pixels')
      source.check(last)
      if (format === 'RGBA') {
        const others: Format[] = ['ARGB', 'ABGR', 'BGRX', 'XRGB', 'XBGR', 'BGR']
        for (const other of others) {
          const small = sample(other, 37, 7)
          small.check(small.load())
        }
      }
    },
  }
}
