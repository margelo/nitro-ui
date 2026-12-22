import { describe, expect, it } from 'nitro-ui-harness'
import { ImageFactory } from 'nitro-ui-renderer/hybrids'

function sweepSymbol() {
  const symbol = ImageFactory.loadFromSymbol('square.fill')
  const stored = symbol.toRawPixelData()
  const scale = Math.round(stored.width / symbol.width)
  const pixW = Math.round(symbol.width * scale)
  const pixH = Math.round(symbol.height * scale)
  const mismatches: string[] = []
  let total = 0
  for (let x = 0; x < 12; x++) {
    for (let w = 1; x + w <= pixW && w <= pixH; w++) {
      total++
      const cropped = symbol.crop(x / scale, 0, (x + w) / scale, w / scale)
      const raw = cropped.toRawPixelData()
      if (raw.width !== w || raw.height !== w) {
        mismatches.push(`x=${x} w=${w} expected=${w}x${w} got=${raw.width}x${raw.height} size=${cropped.width}x${cropped.height}`)
      }
    }
  }
  return { scale, pixW, pixH, total, mismatches }
}

function sweepRaw() {
  const pixels = new Uint8Array(48 * 48 * 4).fill(255)
  const image = ImageFactory.loadFromRawPixelData({ buffer: pixels.buffer, width: 48, height: 48, pixelFormat: 'BGRA' })
  const mismatches: string[] = []
  let total = 0
  for (let x = 0; x < 12; x++) {
    for (let w = 1; x + w <= 48; w++) {
      total++
      const raw = image.crop(x, 0, x + w, w).toRawPixelData()
      if (raw.width !== w || raw.height !== w) mismatches.push(`x=${x} w=${w} got=${raw.width}x${raw.height}`)
    }
  }
  return { total, mismatches }
}

describe('crop probe', () => {
  it('PROBE scale-1 raw control crops exact pixel sizes', () => {
    const r = sweepRaw()
    console.log(`PROBE_RAW total=${r.total} mismatches=${r.mismatches.length}`)
    expect(r.total).toBeGreaterThan(0)
    expect(r.mismatches.slice(0, 4)).toEqual([])
  }, 60000)

  it('PROBE @3x symbol crops exact pixel sizes', () => {
    const r = sweepSymbol()
    console.log(`PROBE_SYMBOL scale=${r.scale} pixels=${r.pixW}x${r.pixH} total=${r.total} mismatches=${r.mismatches.length}`)
    expect(r.scale).toBe(3)
    expect([`total=${r.total}`, `mismatches=${r.mismatches.length}`, ...r.mismatches.slice(0, 4)]).toEqual([`total=${r.total}`, 'mismatches=0'])
  }, 60000)
})
