import { createRef } from 'react'
import { describe, expect, it, render } from 'nitro-ui-harness'
import { Text, View, type ViewDefinitionMap } from 'nitro-ui-renderer'

type Label = ViewDefinitionMap['Text']['view']

describe('Text layout', () => {
  // A centered label can sit on a half pixel. Rounding its two edges separately must not make it
  // narrower or shorter than its text, or the last word wraps onto a line the label clips.
  it('keeps centered labels as large as their text', async () => {
    const rows = Array.from({ length: 200 }, (_, index) => ({
      title: `UI thread ticks: ${index}`,
      centered: createRef<Label>(),
      start: createRef<Label>(),
    }))
    await render(
      <View>
        {rows.map((row) => (
          <View key={row.title}>
            <View layout={{ alignItems: 'center', paddingHorizontal: 20 }}>
              <Text ref={row.centered} fontSize={16}>{row.title}</Text>
            </View>
            <View layout={{ alignItems: 'flex-start' }}>
              <Text ref={row.start} fontSize={16}>{row.title}</Text>
            </View>
          </View>
        ))}
      </View>,
    )

    for (const row of rows) {
      const centered = row.centered.current
      const start = row.start.current
      if (centered === null || start === null) throw new Error(`Did not mount ${row.title}`)
      // The start-aligned label begins on a whole pixel, so its frame matches its measured size.
      const expected = start.getFrame()
      const frame = centered.getFrame()
      expect(frame.width).toBeGreaterThanOrEqual(expected.width)
      expect(frame.height).toBeGreaterThanOrEqual(expected.height)
    }
  })
})
