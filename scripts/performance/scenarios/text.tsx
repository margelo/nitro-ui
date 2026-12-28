import { createRef, type RefObject } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { Text, View, type IOSTextRenderer, type ViewDefinitionMap } from 'nitro-ui-renderer'
import { readFrame } from './readFrame'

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
        const frame = readFrame(original)
        expect(frame.width).toBeGreaterThan(0)
        expect(frame.height).toBeGreaterThan(0)
      }
    },
  }
}
