import { createRef } from 'react'
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { Platform } from 'nitro-ui-core'
import { Text, View, type FontVariant, type IOSTextRenderer, type ViewDefinitionMap } from 'nitro-ui-renderer'

// `letterSpacing` and `fontVariant` change how wide the text is drawn, so layout has to measure the same width.
// These tests read the frame layout gave the native label.

type TextRef = ViewDefinitionMap['Text']['view']

type Typography = {
  fontSize?: number
  letterSpacing?: number
  fontVariant?: FontVariant[]
}

const renderers: IOSTextRenderer[] = ['label', 'core-text']
const word = 'Spacing'
const fontSize = 20
// Frames are rounded up to whole pixels, which is at most half a point on the least dense screen.
const rounding = 1

function createScene(renderer: IOSTextRenderer) {
  const label = createRef<TextRef>()
  const element = (text: string, typography: Typography) => (
    <View layout={{ alignItems: 'flex-start' }}>
      {renderer === 'core-text' ? (
        <Text ref={label} fontSize={fontSize} numberOfLines={1} iosRenderer="core-text" {...typography}>{text}</Text>
      ) : (
        <Text ref={label} fontSize={fontSize} numberOfLines={1} iosRenderer="label" {...typography}>{text}</Text>
      )}
    </View>
  )
  /** The width of the label once layout has measured `text`. */
  async function width(text: string) {
    let measured = 0
    await waitFor(() => {
      const view = label.current
      expect(view?.text).toBe(text)
      measured = view?.getFrame().width ?? 0
      expect(measured).toBeGreaterThan(0)
    })
    return measured
  }
  return { element: element, width: width }
}

/** Renders `text` with each typography in turn and returns the widths layout gave it. */
async function measure(renderer: IOSTextRenderer, text: string, steps: Typography[]) {
  const scene = createScene(renderer)
  const widths: number[] = []
  let view: Awaited<ReturnType<typeof render>> | undefined
  for (const typography of steps) {
    const element = scene.element(text, typography)
    if (view === undefined) {
      view = await render(element)
    } else {
      await view.rerender(element)
    }
    // A frame passes between the commit and the layout that reads the new measurement.
    await nextFrames()
    widths.push(await scene.width(text))
  }
  await view?.unmount()
  return widths
}

function nextFrames() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve())
    })
  })
}

describe('Text letterSpacing in wrapped text', () => {
  const sentence = 'The quick brown fox jumps over the lazy dog and keeps running.'

  it('wraps onto more lines with the spacing and back without it', async () => {
    const label = createRef<TextRef>()
    const element = (letterSpacing: number | undefined) => (
      <Text ref={label} fontSize={16} letterSpacing={letterSpacing} iosRenderer="label" layout={{ width: 200 }}>{sentence}</Text>
    )
    async function lines() {
      await nextFrames()
      let count = 0
      await waitFor(() => {
        count = label.current?.lineCount ?? 0
        expect(count).toBeGreaterThan(0)
      })
      const height = label.current?.getFrame().height ?? 0
      return { count: count, height: height }
    }
    const view = await render(element(undefined))
    const plain = await lines()
    await view.rerender(element(3))
    const spaced = await lines()
    expect(spaced.count).toBeGreaterThan(plain.count)
    expect(spaced.height).toBeGreaterThan(plain.height)
    await view.rerender(element(undefined))
    const restored = await lines()
    expect(restored).toEqual(plain)
  })
})

for (const renderer of renderers) {
  describe(`Text letterSpacing (${renderer})`, () => {
    it('widens the measured text by the spacing of every character', async () => {
      const [plain = 0, spaced = 0] = await measure(renderer, word, [{}, { letterSpacing: 4 }])
      const added = spaced - plain
      // A platform may leave out the spacing after the last character.
      expect(added).toBeGreaterThanOrEqual((word.length - 1) * 4 - rounding)
      expect(added).toBeLessThanOrEqual(word.length * 4 + rounding)
    })

    it('narrows the measured text with a negative spacing', async () => {
      const [plain = 0, tight = 0] = await measure(renderer, word, [{}, { letterSpacing: -1 }])
      const removed = plain - tight
      expect(removed).toBeGreaterThanOrEqual((word.length - 1) * 1 - rounding)
      expect(removed).toBeLessThanOrEqual(word.length * 1 + rounding)
    })

    it('restores the width when the spacing is removed', async () => {
      const [plain = 0, spaced = 0, restored = 0] = await measure(renderer, word, [{}, { letterSpacing: 4 }, {}])
      expect(spaced).toBeGreaterThan(plain)
      expect(restored).toBe(plain)
    })

    it('turns off kerning with a zero spacing on iOS only', async () => {
      const [kerned = 0, zero = 0] = await measure(renderer, 'AVAVAVAVAVAVAVAV', [{}, { letterSpacing: 0 }])
      if (Platform.OS === 'ios') {
        expect(zero - kerned).toBeGreaterThan(rounding)
      } else {
        expect(zero).toBe(kerned)
      }
    })

    it('keeps the spacing when the font size changes', async () => {
      const [small = 0, smallSpaced = 0, largeSpaced = 0, large = 0] = await measure(renderer, word, [
        { fontSize: 10 },
        { fontSize: 10, letterSpacing: 4 },
        { fontSize: 30, letterSpacing: 4 },
        { fontSize: 30 },
      ])
      const addedSmall = smallSpaced - small
      const addedLarge = largeSpaced - large
      expect(Math.abs(addedLarge - addedSmall)).toBeLessThanOrEqual(2 * rounding)
    })
  })

  describe(`Text fontVariant (${renderer})`, () => {
    it('gives every digit the same width with tabular-nums', async () => {
      const typography: Typography = { fontVariant: ['tabular-nums'] }
      const [ones = 0] = await measure(renderer, '1111111111', [typography])
      const [zeros = 0] = await measure(renderer, '0000000000', [typography])
      expect(ones).toBe(zeros)
    })

    it('draws a narrower 1 with proportional-nums', async () => {
      const typography: Typography = { fontVariant: ['proportional-nums'] }
      const [ones = 0] = await measure(renderer, '1111111111', [typography])
      const [zeros = 0] = await measure(renderer, '0000000000', [typography])
      expect(zeros - ones).toBeGreaterThan(rounding)
    })

    it('measures again when the variant changes', async () => {
      const [proportional = 0, tabular = 0, again = 0] = await measure(renderer, '1111111111', [
        { fontVariant: ['proportional-nums'] },
        { fontVariant: ['tabular-nums'] },
        { fontVariant: ['proportional-nums'] },
      ])
      expect(tabular - proportional).toBeGreaterThan(rounding)
      expect(again).toBe(proportional)
    })

    it('combines variants and letter spacing', async () => {
      const [tabular = 0, spaced = 0] = await measure(renderer, '1111111111', [
        { fontVariant: ['tabular-nums', 'lining-nums'] },
        { fontVariant: ['tabular-nums', 'lining-nums'], letterSpacing: 2 },
      ])
      const added = spaced - tabular
      expect(added).toBeGreaterThanOrEqual(9 * 2 - rounding)
      expect(added).toBeLessThanOrEqual(10 * 2 + rounding)
    })
  })
}
