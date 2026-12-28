import { createRef } from 'react'
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import {
  List, ListDataSource, TextInput, View,
  type ListItem, type ListRenderers, type TextInputRef,
} from 'nitro-ui-renderer'

// An input that changes its text outside a React commit asks for a layout pass of its own. When that pass
// makes the List taller, UIKit places the rows that came into view inside the pass, and rendering one of
// them lays out every other row that is dirty. A row that got a new height there used to invalidate the
// layout UIKit was still reading, and the app crashed.

const itemSize = 64
const screenHeight = 640
// Tall enough that the rows at the end are placed only once the input above the List has shrunk.
const longText = Array.from({ length: 12 }, () => 'line').join('\n')

type RowTypes = { input: Record<string, never>; row: { index: number } }

const items: readonly ListItem<RowTypes>[] = [
  { key: 'input', type: 'input', data: {} },
  ...Array.from({ length: 30 }, (_, index) => ({ key: `${index}`, type: 'row' as const, data: { index: index } })),
]

describe('A List row that changes size while a layout pass places other rows', () => {
  it('keeps the new row height and shows the rows that came into view', async () => {
    const header = createRef<TextInputRef>()
    const input = createRef<TextInputRef>()
    const rendered = new Set<number>()
    const dataSource = new ListDataSource<RowTypes>()
    dataSource.replaceData(items)
    const renderers: ListRenderers<RowTypes> = {
      input: () => <TextInput ref={input} multiline defaultValue="one line" layout={{ height: undefined }} />,
      row: ({ item }) => {
        rendered.add(item.data.index)
        return <View layout={{ height: itemSize }} />
      },
    }
    await render(
      <View layout={{ height: screenHeight }}>
        <TextInput ref={header} multiline defaultValue={longText} layout={{ height: undefined }} />
        <List dataSource={dataSource} renderers={renderers} estimatedItemSize={itemSize} />
      </View>,
    )
    await waitFor(() => expect(rendered.has(0)).toBe(true), { timeout: 3000 })
    const headerHeight = header.current?.getFrame().height ?? 0
    const inputHeight = input.current?.getFrame().height ?? 0
    const lastVisible = Math.max(...rendered)

    header.current?.setText('')
    input.current?.setText('one\ntwo\nthree')

    await waitFor(() => {
      expect(header.current?.getFrame().height).toBeLessThan(headerHeight)
      expect(input.current?.getFrame().height).toBeGreaterThan(inputHeight)
      expect(Math.max(...rendered)).toBeGreaterThan(lastVisible)
    }, { timeout: 3000 })
  })
})
