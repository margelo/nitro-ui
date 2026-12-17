import { createRef } from 'react'
import { expect, render, waitFor } from 'nitro-ui-harness'
import {
  List, ListDataSource, ScrollView, ScrollViewContent, Text, View,
  type ListItem, type ListRef, type ListRenderers, type ScrollViewRef, type ViewRef,
} from 'nitro-ui-renderer'

type Rows = { row: number }
const rowHeight = 48
const targetIndex = 12
const targetOffset = 480
const rows: ListItem<Rows>[] = Array.from({ length: 64 }, (_, index) => ({
  type: 'row', key: String(index), height: rowHeight, data: index,
}))
const targets = [
  { offset: 96, key: '4' },
  { offset: 720, key: '17' },
  { offset: 192, key: '7' },
  { offset: targetOffset, key: String(targetIndex) },
]

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => { resolve() })
  })
}

export async function prepareImperativeScroll() {
  const scrollView = createRef<ScrollViewRef>()
  const list = createRef<ListRef<Rows>>()
  const viewport = createRef<ViewRef>()
  const targetRow = createRef<ViewRef>()
  let scrollOffset: number | undefined
  let listOffset: number | undefined
  const renderers: ListRenderers<Rows> = {
    row: ({ item, index }) => (
      <View ref={index === targetIndex ? targetRow : undefined}>
        <Text>{`List row ${item.data}`}</Text>
      </View>
    ),
  }
  const source = new ListDataSource<Rows>()
  source.replaceData(rows)
  await render(
    <View layout={{ flex: 1 }}>
      <ScrollView ref={scrollView} layout={{ height: 144, flex: 0 }}
        onScroll={(event) => { scrollOffset = event.contentOffset.y }}>
        <ScrollViewContent>
          {rows.map((row) => <View key={row.key} layout={{ height: rowHeight, flexShrink: 0 }} />)}
        </ScrollViewContent>
      </ScrollView>
      <View ref={viewport} layout={{ height: 192 }}>
        <List ref={list} dataSource={source} renderers={renderers}
          onScroll={(event) => { listOffset = event.contentOffset.y }} />
      </View>
    </View>,
  )
  const scrollViewRef = scrollView.current
  const listRef = list.current
  if (scrollViewRef === null || listRef === null) throw new Error('Did not mount both scroll views')
  await nextFrame()
  await nextFrame()

  return {
    async run() {
      for (let pass = 0; pass < 6; pass++) {
        for (const { offset, key } of targets) {
          scrollViewRef.scrollTo({ y: offset })
          listRef.scrollToItem({ type: 'row', key: key })
          await nextFrame()
        }
      }
      await nextFrame()
    },
    async verify() {
      await waitFor(() => {
        const row = targetRow.current
        const listViewport = viewport.current
        if (row === null || listViewport === null || scrollOffset === undefined || listOffset === undefined) {
          throw new Error('Did not reach both native scroll targets')
        }
        expect(Math.abs(scrollOffset - targetOffset)).toBeLessThanOrEqual(1)
        expect(Math.abs(listOffset - targetIndex * rowHeight)).toBeLessThanOrEqual(1)
        const viewportY = listViewport.getFrameInWindow().y
        expect(Math.abs(row.getFrameInWindow().y - viewportY)).toBeLessThanOrEqual(1)
      })
    },
  }
}
