import { createRef, type RefObject } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { Text, View, type IOSTextRenderer, type ViewDefinitionMap } from 'nitro-ui-renderer'

type TextRef = ViewDefinitionMap['Text']['view']

type PriceRow = {
  key: number
  label: RefObject<TextRef | null>
}

const REVISIONS = 31

/** Every row gets different digits and often a different length in each revision, so each update shapes and measures a new line. */
function price(row: number, revision: number): string {
  const cents = (row * 7919 + revision * 104729) % 1000000
  const amount = cents / 100
  return amount.toFixed(2)
}

function PriceRows({ rows, revision, renderer }: { rows: PriceRow[]; revision: number; renderer: IOSTextRenderer }) {
  return (
    <View layout={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {rows.map((row) => (
        <View key={row.key} layout={{ width: 64, height: 16, alignItems: 'flex-start' }}>
          <Text ref={row.label} fontSize={12} numberOfLines={1} iosRenderer={renderer}>
            {price(row.key, revision)}
          </Text>
        </View>
      ))}
    </View>
  )
}

/** Changes the text of 128 mounted one-line labels 31 times. Only iOS reads `renderer`. */
export async function prepareTextUpdate(renderer: IOSTextRenderer) {
  const rows = Array.from({ length: 128 }, (_, index) => ({
    key: index,
    label: createRef<TextRef>(),
  }))
  const tree = await render(<PriceRows rows={rows} revision={0} renderer={renderer} />)
  const mounted = rows.map((row) => {
    const label = row.label.current
    if (label === null) throw new Error(`Missing initial label for row ${row.key}`)
    const initial = price(row.key, 0)
    expect(label.text).toBe(initial)
    return { key: row.key, ref: row.label, original: label }
  })

  return {
    async run() {
      for (let revision = 1; revision <= REVISIONS; revision++) {
        await tree.rerender(<PriceRows rows={rows} revision={revision} renderer={renderer} />)
      }
    },
    verify() {
      for (const { key, ref, original } of mounted) {
        expect(ref.current).toBe(original)
        const final = price(key, REVISIONS)
        expect(original.text).toBe(final)
        const frame = original.getFrame()
        expect(frame.width).toBeGreaterThan(0)
        expect(frame.height).toBeGreaterThan(0)
      }
    },
  }
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => { resolve() })
  })
}

/** Text of a different length in each row, so every label shapes, measures and draws its own line. */
function title(row: number): string {
  const name = 'Roasted vegetable bowl'.slice(0, 6 + (row * 5) % 17)
  return `${name} ${price(row, 0)}`
}

/**
 * Mounts 256 one-line labels and waits until they are on screen. Only iOS reads `renderer`.
 * The labels use 32 font sizes that no other workload draws, different ones for each renderer,
 * so their glyphs are drawn for the first time, like in the first frame of an app.
 */
export async function prepareTextMount(renderer: IOSTextRenderer) {
  const tree = await render(null)
  const firstSize = renderer === 'core-text' ? 10.125 : 10
  const rows = Array.from({ length: 256 }, (_, index) => ({
    key: index,
    text: title(index),
    fontSize: firstSize + (index % 32) * 0.25,
    label: createRef<TextRef>(),
  }))
  await nextFrame()

  return {
    async run() {
      await tree.rerender(
        <View layout={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {rows.map((row) => (
            <View key={row.key} layout={{ width: 96, height: 24, alignItems: 'flex-start' }}>
              <Text ref={row.label} fontSize={row.fontSize} numberOfLines={1} iosRenderer={renderer}>
                {row.text}
              </Text>
            </View>
          ))}
        </View>,
      )
      // The labels draw their text in the frame after React commits.
      await nextFrame()
      await nextFrame()
    },
    verify() {
      for (const row of rows) {
        const label = row.label.current
        if (label === null || label.parent === undefined) throw new Error(`Did not mount label ${row.key}`)
        expect(label.text).toBe(row.text)
        const frame = label.getFrame()
        expect(frame.width).toBeGreaterThan(0)
        expect(frame.height).toBeGreaterThan(0)
      }
    },
  }
}
