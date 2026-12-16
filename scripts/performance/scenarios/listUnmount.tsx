import { createRef } from 'react'
import { expect, render, waitFor } from 'nitro-ui-harness'
import { List, ListDataSource, Text, View, type ListItem, type ListRenderers, type ViewDefinitionMap } from 'nitro-ui-renderer'

type Rows = { row: { title: string } }
type ViewRef = ViewDefinitionMap['View']['view']
type TextRef = ViewDefinitionMap['Text']['view']

const LIST_COUNT = 4
const ROWS_PER_LIST = 1024

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => { resolve() })
  })
}

export async function prepareListUnmount() {
  const lists = Array.from({ length: LIST_COUNT }, (_, list) => {
    const source = new ListDataSource<Rows>()
    source.replaceData(Array.from({ length: ROWS_PER_LIST }, (_, index) => ({
      type: 'row',
      key: String(index),
      height: 16,
      data: { title: `List ${list} row ${index}` },
    } satisfies ListItem<Rows>)))
    const firstRow = createRef<TextRef>()
    const renderers: ListRenderers<Rows> = {
      row: ({ item, index }) => (
        <Text ref={index === 0 ? firstRow : undefined} layout={{ height: 16 }}>{item.data.title}</Text>
      ),
    }
    return { source: source, renderers: renderers, firstRow: firstRow, wrapper: createRef<ViewRef>() }
  })
  const tree = await render(
    <View layout={{ flex: 1 }}>
      {lists.map((list, index) => (
        <View key={index} ref={list.wrapper} layout={{ flex: 1 }}>
          <List dataSource={list.source} renderers={list.renderers} />
        </View>
      ))}
    </View>,
  )
  const mounted = await waitFor(() => lists.map((list) => {
    const wrapper = list.wrapper.current
    const row = list.firstRow.current
    if (wrapper === null || row === null || row.parent === undefined) throw new Error('Did not bind the first row of every list')
    return wrapper
  }))
  await nextFrame()

  return {
    async run() {
      await tree.rerender(<View layout={{ flex: 1 }} />)
      // Includes the native work each list posts for after the commit.
      await nextFrame()
      await nextFrame()
    },
    verify() {
      // Both arms run this scenario, so it checks only what they share: every list left the screen.
      for (const [index, wrapper] of mounted.entries()) {
        expect(wrapper.parent).toBeUndefined()
        expect(lists[index]?.wrapper.current).toBeNull()
      }
    },
  }
}
