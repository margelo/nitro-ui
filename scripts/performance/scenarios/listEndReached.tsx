import { expect, render } from 'nitro-ui-harness'
import { List, ListDataSource, View, type ListItem, type ListRenderers } from 'nitro-ui-renderer'

type Rows = { row: { index: number } }
type Anchor = { type: 'row'; key: string; alignment: number }

const rowHeight = 48
const rowsPerPage = 32
const pages = 12
const viewportHeight = 480

function makeRows(count: number): ListItem<Rows>[] {
  return Array.from({ length: count }, (_, index) => ({
    type: 'row',
    key: String(index),
    height: rowHeight,
    data: { index: index },
  }))
}

const renderers: ListRenderers<Rows> = {
  row: () => <View layout={{ height: rowHeight }} />,
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => { resolve() })
  })
}

/**
 * Pages through a list 12 times. Each round jumps to the last row, gives the native list two frames to report its
 * end and appends a page, which moves the end out of the threshold again. The scenario appends the pages itself, so
 * a revision whose list does not report its end does the same work.
 */
export async function prepareListEndReached() {
  const source = new ListDataSource<Rows>()
  const firstPage = makeRows(rowsPerPage)
  source.replaceData(firstPage)
  const distances: number[] = []
  let reportedStart: (() => void) | undefined
  const callbacks = {
    onStartReached: () => {
      reportedStart?.()
    },
    onEndReached: (info: { distanceFromEnd: number }) => {
      distances.push(info.distanceFromEnd)
    },
    onEndReachedThreshold: 0,
  }
  function screen(anchor: Anchor | undefined) {
    return (
      <List
        dataSource={source}
        renderers={renderers}
        anchorItem={anchor}
        estimatedItemSize={rowHeight}
        {...callbacks}
        layout={{ flex: 0, height: viewportHeight }}
      />
    )
  }
  // A list that opens at its first row reports its start. A revision without the callbacks ignores them.
  const supported = await new Promise<boolean>((resolve) => {
    reportedStart = () => { resolve(true) }
    setTimeout(() => { resolve(false) }, 1000)
    void render(screen(undefined))
  })
  reportedStart = undefined
  const tree = await render(screen(undefined))
  // The first page is longer than the viewport, so the list opens outside the threshold.
  expect(rowsPerPage * rowHeight).toBeGreaterThan(viewportHeight)
  await nextFrame()

  return {
    async run() {
      for (let page = 1; page <= pages; page++) {
        const count = page * rowsPerPage
        await tree.rerender(screen({ type: 'row', key: String(count - 1), alignment: 1 }))
        await nextFrame()
        await nextFrame()
        const rows = makeRows(count + rowsPerPage)
        source.replaceData(rows)
        await nextFrame()
      }
    },
    verify() {
      expect(source.itemCount).toBe((pages + 1) * rowsPerPage)
      if (supported === false) return
      expect(distances).toHaveLength(pages)
      for (const distance of distances) expect(distance).toBe(0)
    },
  }
}
