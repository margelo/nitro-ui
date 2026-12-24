import { createRef } from 'react'
import { describe, expect, it, render } from 'nitro-ui-harness'
import { View, type ViewRef } from 'nitro-ui-renderer'

describe('aspectRatio', () => {
  it('clears a previous ratio at zero without pushing the next view off screen', async () => {
    const image = createRef<ViewRef>()
    const caption = createRef<ViewRef>()
    const content = (ratio: number) => (
      <View layout={{ width: 200, height: 200, flexDirection: 'column' }}>
        <View ref={image} layout={{ width: 100, aspectRatio: ratio }} />
        <View ref={caption} layout={{ width: 100, height: 20 }} />
      </View>
    )

    const tree = await render(content(2))
    expect(image.current?.getFrame().height).toBe(50)
    await tree.rerender(content(0))
    expect(image.current?.getFrame().height).toBe(0)
    expect(caption.current?.getFrame().y).toBe(0)
    expect(caption.current?.getFrame().height).toBe(20)
    await tree.rerender(content(2))
    expect(caption.current?.getFrame().y).toBe(50)
  })
})
