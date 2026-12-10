import { expect, test } from 'bun:test'
import { stylePropSetters } from '../src/StylePropSetters'
import type { View } from '../src/specs/View.nitro'

// Mirrors the validation in Android's ViewState.setScale.
function androidView() {
  const calls: number[][] = []
  const view = {
    setScale(x: number, y: number, z: number) {
      if (!(z === 1 || (z === x && x === y))) {
        throw new Error('Android views support X/Y scale; independent Z scale is unavailable.')
      }
      calls.push([x, y])
    },
  } as unknown as View
  return { view, calls }
}

function apply(style: Record<string, number>) {
  const { view, calls } = androidView()
  for (const key of Object.keys(style)) {
    stylePropSetters.get(key as never)!(view, style as never, key, {} as never)
  }
  return calls[calls.length - 1]
}

test('scale with scaleX override does not throw on Android', () => {
  expect(apply({ scale: 2, scaleX: 3 })).toEqual([3, 2])
})
test('scale with scaleY override does not throw on Android', () => {
  expect(apply({ scale: 0.5, scaleY: 1 })).toEqual([0.5, 1])
})
test('mirror and shrink does not throw on Android', () => {
  expect(apply({ scale: 0.9, scaleX: -0.9 })).toEqual([-0.9, 0.9])
})
