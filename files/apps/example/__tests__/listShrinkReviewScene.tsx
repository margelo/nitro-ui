import { useLayoutEffect } from 'react'
import { List, ListDataSource, View, type ListItem, type ListRenderers, type ScrollEvent } from 'nitro-ui-renderer'

export const itemSize = 64
export const viewportSize = 320
const itemCount = 1000
export const farIndex = 500

type RowTypes = { row: { index: number } }
type Offset = ScrollEvent['contentOffset']
export type Anchor = { type: 'row'; key: string; alignment: number }

const items: readonly ListItem<RowTypes>[] = Array.from({ length: itemCount }, (_, index) => ({
  key: `${index}`,
  type: 'row',
  data: { index: index },
}))
export const farAnchor: Anchor = { type: 'row', key: `${farIndex}`, alignment: 0 }
export const row7Top: Anchor = { type: 'row', key: '7', alignment: 0 }
export const row7End: Anchor = { type: 'row', key: '7', alignment: 1 }

export function createScene(shrinkTo: number[]) {
  const dataSource = new ListDataSource<RowTypes>()
  dataSource.replaceData(items)
  const offsets: Offset[] = []
  const scene = { offsets: offsets, reached: false }
  function Row({ index }: { index: number }) {
    useLayoutEffect(() => {
      if (index !== farIndex || scene.reached) return
      scene.reached = true
      for (const count of shrinkTo) dataSource.replaceData(items.slice(0, count))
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
