import { describe, expect, it } from 'nitro-ui-harness'
import { ImageFactory } from 'nitro-ui-renderer/hybrids'

describe('Image.mirrorHorizontally', () => {
  it('mirrors a quarter-turned image across its displayed width', () => {
    const image = ImageFactory.loadFromRawPixelData({
      width: 4,
      height: 2,
      pixelFormat: 'BGRA',
      buffer: new Uint8Array([
        0, 0, 255, 255, 0, 255, 0, 255, 255, 0, 0, 255, 255, 255, 255, 255,
        255, 255, 0, 255, 255, 0, 255, 255, 0, 255, 255, 255, 0, 0, 0, 255,
      ]).buffer,
    })

    for (const degrees of [90, -90]) {
      const flagged = image.rotate(degrees, true)
      const displayed = flagged.resize(2, 4)
      const expected = displayed.mirrorHorizontally().resize(2, 4).toRawPixelData()
      const actual = flagged.mirrorHorizontally().resize(2, 4).toRawPixelData()
      expect(Array.from(new Uint8Array(actual.buffer))).toEqual(Array.from(new Uint8Array(expected.buffer)))
    }
  })
})
