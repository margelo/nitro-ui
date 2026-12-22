import { useLayoutEffect } from 'react'
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { List, ListDataSource, View, type ListItem, type ListRenderers, type ScrollEvent } from 'nitro-ui-renderer'

// UIKit renders the rows it scrolls to during its own layout pass. A row renders through a
// synchronous JS call, and the runtime drains microtasks when that call returns, so a list
// update the row queued could run in the middle of that pass. When the update removed the
// row UIKit was placing, UIKit asked the data source for an index path that no longer
// existed and the app crashed.

const itemSize = 64
const viewportSize = 320
const itemCount = 1000
const farIndex = 500
const shrunkCount = 8

type RowTypes = { row: { index: number } }
type Offset = ScrollEvent['contentOffset']
type Anchor = { type: 'row'; key: string; alignment: number }

const items: readonly ListItem<RowTypes>[] = Array.from({ length: itemCount }, (_, index) => ({
  key: `${index}`,
  type: 'row',
  data: { index: index },
}))
const shrunkItems = items.slice(0, shrunkCount)
const farAnchor: Anchor = { type: 'row', key: `${farIndex}`, alignment: 0 }
const lastShrunkAnchor: Anchor = { type: 'row', key: `${shrunkCount - 1}`, alignment: 1 }

function createScene() {
  const dataSource = new ListDataSource<RowTypes>()
  dataSource.replaceData(items)
  const offsets: Offset[] = []
  const scene = { offsets: offsets, shrunk: false }
  function Row({ index }: { index: number }) {
    useLayoutEffect(() => {
      if (index !== farIndex || scene.shrunk) return
      scene.shrunk = true
      dataSource.replaceData(shrunkItems)
    }, [index])
    return <View layout={{ height: itemSize }} />
  }
  const renderers: ListRenderers<RowTypes> = {
    row: ({ item }) => <Row index={item.data.index} />,
  }
  const onScroll = (event: ScrollEvent) => {
    offsets.push(event.contentOffset)
  }
  const element = (anchor: Anchor | undefined) => (
    <List
      dataSource={dataSource}
      renderers={renderers}
      anchorItem={anchor}
      estimatedItemSize={itemSize}
      onScroll={onScroll}
      layout={{ flex: 0, height: viewportSize }}
    />
  )
  return Object.assign(scene, { element: element })
}

describe('List data that shrinks while the list lays out its rows', () => {
  it('applies the smaller snapshot after the layout pass', async () => {
    const scene = createScene()
    const view = await render(scene.element(undefined))
    // The jump makes UIKit render the far row in its next layout pass, outside any JS call.
    await view.rerender(scene.element(farAnchor))
    await waitFor(() => expect(scene.shrunk).toBe(true), { timeout: 3000 })
    // Aligning the last remaining row with the viewport end only lands here if the list now
    // holds exactly the smaller snapshot.
    await view.rerender(scene.element(lastShrunkAnchor))
    const endOffset = shrunkCount * itemSize - viewportSize
    const y = expect.closeTo(endOffset, 0)
    await waitFor(() => expect(scene.offsets.at(-1)).toEqual({ x: 0, y: y }), { timeout: 3000 })
  })
})
