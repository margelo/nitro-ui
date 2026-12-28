import { createRef } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { View, type ViewRef } from 'nitro-ui-renderer'
import { readFrame } from './readFrame'

const shadowStyle = {
  background: '#ffffff',
  cornerRadius: 8,
  boxShadow: [{ offsetX: 0, offsetY: 3, blurRadius: 10, color: '#00000066' }],
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => { resolve() })
  })
}

export async function prepareBoxShadowMount() {
  const tree = await render(<View style={{ background: '#eeeeee' }} />)
  const cards = Array.from({ length: 48 }, (_, index) => ({
    key: index,
    width: 42 + (index % 4) * 4,
    view: createRef<ViewRef>(),
  }))
  const fixture = (
    <View layout={{ width: 256, flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 8 }}
      style={{ background: '#eeeeee' }}>
      {cards.map((card) => (
        <View key={card.key} ref={card.view} layout={{ width: card.width, height: 24 }} style={shadowStyle} />
      ))}
    </View>
  )
  await nextFrame()

  return {
    async run() {
      await tree.rerender(fixture)
      await nextFrame()
      await nextFrame()
    },
    verify() {
      for (const card of cards) {
        const view = card.view.current
        if (view === null || view.parent === undefined) throw new Error(`Missing native shadow card ${card.key}`)
        const frame = readFrame(view)
        expect(frame.width).toBe(card.width)
        expect(frame.height).toBe(24)
        expect(view.cornerRadius).toBe(shadowStyle.cornerRadius)
      }
    },
  }
}
