import { describe, expect, it } from 'nitro-ui-harness'
import { ImageFactory } from 'nitro-ui-renderer/hybrids'

describe('Image.toRawPixelData', () => {
  it('exports padded rows over a transparent background', () => {
    const size = 30
    const blank = ImageFactory.createBlankImage(size, size, true)
    const blue = ImageFactory.createBlankImage(size, size, true, { r: 0, g: 0, b: 1, a: 0.5 })
    const opaque = ImageFactory.createBlankImage(size, size, true, { r: 1, g: 0, b: 0 })
    const red = opaque.toRawPixelData()
    expect(new Uint8Array(red.buffer)[2]).toBe(255)
    const transparent = blank.toRawPixelData()
    expect(transparent.pixelFormat).toBe('BGRA')
    expect(new Uint8Array(transparent.buffer).every(byte => byte === 0)).toBe(true)

    const translucent = blue.toRawPixelData()
    expect(translucent.pixelFormat).toBe('BGRA')
    const pixels = new Uint8Array(translucent.buffer)
    expect(pixels.length).toBe(size * size * 4)
    const expected = [128, 0, 0, 128]
    expect(pixels.every((byte, index) => byte === expected[index % 4])).toBe(true)
  })
})
