import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { List, ListDataSource, View, type ListItem, type ListRenderers } from 'nitro-ui-renderer'

// The list measures the distance to its first and last row natively and calls JavaScript once
// per visit to a threshold. `anchorItem` moves the list here, so the tests need no touches.

// 64 points is a whole number of pixels at every common Android density, so every row is
// exactly this long and the expected distances are exact.
const itemSize = 64
const viewportSize = 320
const itemCount = 100

type RowTypes = { row: { index: number } }
type Anchor = { type: 'row'; key: string; alignment: number }
type Options = {
  count?: number
  horizontal?: boolean
  startThreshold?: number
  endThreshold?: number
}

function makeItems(count: number): ListItem<RowTypes>[] {
  return Array.from({ length: count }, (_, index) => ({ key: `${index}`, type: 'row', data: { index: index } }))
}

const renderers: ListRenderers<RowTypes> = {
  row: () => <View layout={{ width: itemSize, height: itemSize }} />,
}

/** Places the trailing edge of the row at the trailing edge of the viewport. */
function trailing(index: number): Anchor {
  return { type: 'row', key: `${index}`, alignment: 1 }
}
const startAnchor: Anchor = { type: 'row', key: '0', alignment: 0 }

function createScene(options: Options = {}) {
  const horizontal = options.horizontal === true
  const dataSource = new ListDataSource<RowTypes>()
  const initialItems = makeItems(options.count ?? itemCount)
  dataSource.replaceData(initialItems)
  const starts: number[] = []
  const ends: number[] = []
  let onStartReached = (info: { distanceFromStart: number }) => {
    starts.push(info.distanceFromStart)
  }
  let onEndReached = (info: { distanceFromEnd: number }) => {
    ends.push(info.distanceFromEnd)
  }
  // List fills its parent by default. A fixed viewport makes the distances known.
  const layout = horizontal ? { flex: 0, width: viewportSize, height: itemSize } : { flex: 0, height: viewportSize }
  const element = (anchor: Anchor | undefined, source: ListDataSource<RowTypes> = dataSource) => (
    <List
      dataSource={source}
      renderers={renderers}
      horizontal={horizontal}
      anchorItem={anchor}
      estimatedItemSize={itemSize}
      onStartReached={onStartReached}
      onStartReachedThreshold={options.startThreshold}
      onEndReached={onEndReached}
      onEndReachedThreshold={options.endThreshold}
      layout={layout}
    />
  )
  function replaceCallbacks() {
    onStartReached = (info) => {
      starts.push(info.distanceFromStart)
    }
    onEndReached = (info) => {
      ends.push(info.distanceFromEnd)
    }
  }
  return { dataSource: dataSource, starts: starts, ends: ends, element: element, replaceCallbacks: replaceCallbacks }
}

async function expectReports(reports: number[], expected: number[]) {
  const distances = expected.map((distance) => expect.closeTo(distance, 0))
  await waitFor(() => expect(reports).toEqual(distances), { timeout: 3000 })
}

/** Gives the list time to report something it should not. */
function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 300)
  })
}

describe('List onStartReached and onEndReached', () => {
  it('reports the start of a list that opens at its first row', async () => {
    const scene = createScene()
    await render(scene.element(undefined))
    await expectReports(scene.starts, [0])
    await settle()
    expect(scene.starts).toHaveLength(1)
    expect(scene.ends).toHaveLength(0)
  })

  it('reports each end once per visit', async () => {
    const scene = createScene()
    const view = await render(scene.element(undefined))
    await expectReports(scene.starts, [0])
    await view.rerender(scene.element(trailing(itemCount - 1)))
    await expectReports(scene.ends, [0])
    await view.rerender(scene.element(trailing(50)))
    await settle()
    await view.rerender(scene.element(trailing(itemCount - 1)))
    await expectReports(scene.ends, [0, 0])
    await view.rerender(scene.element(startAnchor))
    await expectReports(scene.starts, [0, 0])
    await settle()
    expect(scene.starts).toHaveLength(2)
    expect(scene.ends).toHaveLength(2)
  })

  it('measures the thresholds in viewport lengths', async () => {
    // Half a viewport is 160 points: three rows from an end are outside it, two are inside.
    const scene = createScene()
    const view = await render(scene.element(trailing(itemCount - 4)))
    await settle()
    expect(scene.ends).toHaveLength(0)
    await view.rerender(scene.element(trailing(itemCount - 3)))
    await expectReports(scene.ends, [2 * itemSize])
    const leading = (index: number): Anchor => ({ type: 'row', key: `${index}`, alignment: 0 })
    await view.rerender(scene.element(leading(3)))
    await settle()
    expect(scene.starts).toHaveLength(0)
    await view.rerender(scene.element(leading(2)))
    await expectReports(scene.starts, [2 * itemSize])
  })

  it('reports only at the edge with a threshold of zero', async () => {
    const scene = createScene({ startThreshold: 0, endThreshold: 0 })
    const view = await render(scene.element(trailing(itemCount - 2)))
    await settle()
    expect(scene.ends).toHaveLength(0)
    await view.rerender(scene.element(trailing(itemCount - 1)))
    await expectReports(scene.ends, [0])
    expect(scene.starts).toHaveLength(0)
  })

  it('reports the end again when rows are added inside the threshold', async () => {
    const scene = createScene({ endThreshold: 4 })
    await render(scene.element(trailing(itemCount - 1)))
    await expectReports(scene.ends, [0])
    const longer = makeItems(itemCount + 10)
    scene.dataSource.replaceData(longer, false)
    await expectReports(scene.ends, [0, 10 * itemSize])
    // The same number of rows is not a new page.
    const sameCount = makeItems(itemCount + 10)
    scene.dataSource.replaceData(sameCount, false)
    await settle()
    expect(scene.ends).toHaveLength(2)
  })

  it('reports the end again when rows are removed inside the threshold', async () => {
    const scene = createScene({ endThreshold: 4 })
    await render(scene.element(trailing(itemCount - 1)))
    await expectReports(scene.ends, [0])
    const shorter = makeItems(itemCount - 5)
    scene.dataSource.replaceData(shorter, false)
    await expectReports(scene.ends, [0, 0])
  })

  it('starts over with a new data source', async () => {
    const scene = createScene()
    const view = await render(scene.element(trailing(itemCount - 1)))
    await expectReports(scene.ends, [0])
    expect(scene.starts).toHaveLength(0)
    // A new source resets the list to its first row. Three rows do not fill the viewport.
    const short = new ListDataSource<RowTypes>()
    const rows = makeItems(3)
    short.replaceData(rows)
    await view.rerender(scene.element(undefined, short))
    await expectReports(scene.starts, [0])
    await expectReports(scene.ends, [0, 0])
  })

  it('does not repeat a report for new callbacks', async () => {
    const scene = createScene()
    const view = await render(scene.element(trailing(itemCount - 1)))
    await expectReports(scene.ends, [0])
    scene.replaceCallbacks()
    await view.rerender(scene.element(trailing(itemCount - 1)))
    await settle()
    expect(scene.ends).toHaveLength(1)
  })

  it('reports both ends of rows that do not fill the viewport', async () => {
    const scene = createScene({ count: 3 })
    await render(scene.element(undefined))
    await expectReports(scene.starts, [0])
    await expectReports(scene.ends, [0])
  })

  it('stays quiet without rows and reports once they arrive', async () => {
    const scene = createScene({ count: 0 })
    await render(scene.element(undefined))
    await settle()
    expect(scene.starts).toHaveLength(0)
    expect(scene.ends).toHaveLength(0)
    const page = makeItems(3)
    scene.dataSource.replaceData(page, false)
    await expectReports(scene.starts, [0])
    await expectReports(scene.ends, [0])
  })

  it('measures a horizontal list along the x axis', async () => {
    const scene = createScene({ horizontal: true })
    const view = await render(scene.element(undefined))
    await expectReports(scene.starts, [0])
    await view.rerender(scene.element(trailing(itemCount - 3)))
    await expectReports(scene.ends, [2 * itemSize])
    await view.rerender(scene.element(trailing(itemCount - 1)))
    await settle()
    expect(scene.ends).toHaveLength(1)
  })
})
