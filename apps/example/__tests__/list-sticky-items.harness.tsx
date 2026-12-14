import { createRef } from 'react'
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { List, ListDataSource, View, type ListItem, type ListRenderers, type ViewRef } from 'nitro-ui-renderer'

// A sticky row stays at the top edge of the list once it is scrolled past. The list draws it
// with a second copy of the row, so a pinned header has a mounted view at the top of the list.
// `anchorItem` moves the list here, so the tests need no touches.

// 64 and 48 points are whole numbers of pixels at every common Android density, so the
// expected positions are exact.
const rowSize = 64
const headerSize = 48
const viewportSize = 320
const sectionCount = 5
const rowsPerSection = 10

type RowTypes = { header: { height: number }; row: { index: number } }
type Anchor = { type: 'row'; key: string; alignment: number }
type Sticky = { type: 'header'; key: string }

function makeItems(): ListItem<RowTypes>[] {
  const items: ListItem<RowTypes>[] = []
  for (let section = 0; section < sectionCount; section++) {
    items.push({ key: `s${section}`, type: 'header', data: { height: headerSize } })
    for (let index = 0; index < rowsPerSection; index++) {
      items.push({ key: `s${section}-r${index}`, type: 'row', data: { index: index } })
    }
  }
  return items
}

const headers: Sticky[] = Array.from({ length: sectionCount }, (_, section) => ({ type: 'header', key: `s${section}` }))

function createScene() {
  const dataSource = new ListDataSource<RowTypes>()
  const items = makeItems()
  dataSource.replaceData(items)
  const viewport = createRef<ViewRef>()
  // The mounted views of each header: its row, and its pinned copy while there is one.
  const mounted = new Map<string, Set<ViewRef>>()
  function track(key: string) {
    return (view: ViewRef | null) => {
      if (view === null) return
      const views = mounted.get(key) ?? new Set<ViewRef>()
      mounted.set(key, views)
      views.add(view)
      return () => {
        views.delete(view)
      }
    }
  }
  const renderers: ListRenderers<RowTypes> = {
    header: ({ item }) => <View ref={track(item.key)} layout={{ width: rowSize, height: item.data.height }} />,
    row: () => <View layout={{ width: rowSize, height: rowSize }} />,
  }
  const element = (anchor: Anchor | undefined, stickyItems: readonly Sticky[] | undefined, horizontal = false) => (
    <View layout={{ paddingTop: 96 }}>
      <View ref={viewport} layout={{ height: viewportSize }}>
        <List
          dataSource={dataSource}
          renderers={renderers}
          horizontal={horizontal}
          anchorItem={anchor}
          stickyItems={stickyItems}
          estimatedItemSize={rowSize}
        />
      </View>
    </View>
  )
  /** Frames of the header's mounted views, relative to the top of the list. */
  function frames(key: string) {
    const list = viewport.current
    if (list === null) throw new Error('Did not mount the list')
    const listTop = list.getFrameInWindow().y
    const views = mounted.get(key) ?? new Set<ViewRef>()
    return Array.from(views, (view) => {
      const frame = view.getFrameInWindow()
      return { top: frame.y - listTop, height: frame.height }
    })
  }
  async function expectHeader(key: string, top: number, height = headerSize) {
    await waitFor(() => {
      const found = frames(key)
      const matches = found.some((frame) => Math.abs(frame.top - top) < 0.5 && Math.abs(frame.height - height) < 0.5)
      if (matches === false) {
        throw new Error(`No view of header ${key} at ${top} with height ${height}: ${JSON.stringify(found)}`)
      }
    }, { timeout: 3000 })
  }
  function views(key: string) {
    const found = mounted.get(key) ?? new Set<ViewRef>()
    return Array.from(found)
  }
  function hasHeaderAt(key: string, top: number) {
    return frames(key).some((frame) => Math.abs(frame.top - top) < 0.5)
  }
  return {
    dataSource: dataSource,
    element: element,
    frames: frames,
    views: views,
    expectHeader: expectHeader,
    hasHeaderAt: hasHeaderAt,
  }
}

function leading(key: string): Anchor {
  return { type: 'row', key: key, alignment: 0 }
}

function trailing(key: string): Anchor {
  return { type: 'row', key: key, alignment: 1 }
}

/** Gives the list time to pin something it should not. */
function settle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 300)
  })
}

describe('List stickyItems', () => {
  it('leaves a header in its row until it is scrolled past', async () => {
    const scene = createScene()
    await render(scene.element(undefined, headers))
    await scene.expectHeader('s0', 0)
    await settle()
    expect(scene.frames('s0')).toHaveLength(1)
  })

  it('pins the header of the section in view to the top', async () => {
    const scene = createScene()
    const view = await render(scene.element(undefined, headers))
    await scene.expectHeader('s0', 0)
    const row = scene.views('s0')
    await view.rerender(scene.element(leading('s0-r5'), headers))
    // The row's own view has scrolled out, so the view at the top is the pinned copy.
    await waitFor(() => {
      const copies = scene.views('s0').filter((candidate) => row.includes(candidate) === false)
      expect(copies.length).toBeGreaterThan(0)
    }, { timeout: 3000 })
    await scene.expectHeader('s0', 0)
  })

  it('lets the next header push the pinned one out', async () => {
    const scene = createScene()
    // Four rows of the second section end at the bottom edge, so its header starts 16 points
    // below the top and leaves the 48 point header above it 32 points out of view.
    await render(scene.element(trailing('s1-r3'), headers))
    await scene.expectHeader('s1', 16)
    await scene.expectHeader('s0', 16 - headerSize)
  })

  it('pins the next header once it reaches the top', async () => {
    const scene = createScene()
    const view = await render(scene.element(leading('s0-r5'), headers))
    await scene.expectHeader('s0', 0)
    await view.rerender(scene.element(leading('s1-r5'), headers))
    await scene.expectHeader('s1', 0)
    await view.rerender(scene.element(leading('s3-r2'), headers))
    await scene.expectHeader('s3', 0)
  })

  it('pins a row that becomes sticky while it is scrolled past', async () => {
    const scene = createScene()
    const view = await render(scene.element(leading('s0-r5'), undefined))
    await settle()
    expect(scene.hasHeaderAt('s0', 0)).toBe(false)
    await view.rerender(scene.element(leading('s0-r5'), headers))
    await scene.expectHeader('s0', 0)
  })

  it('renders the pinned copy again when its row changes', async () => {
    const scene = createScene()
    await render(scene.element(leading('s0-r5'), headers))
    await scene.expectHeader('s0', 0)
    scene.dataSource.updateItem(0, { key: 's0', type: 'header', data: { height: 80 } })
    await scene.expectHeader('s0', 0, 80)
  })

  it('takes the pinned copy away when the rows stop being sticky', async () => {
    const scene = createScene()
    const view = await render(scene.element(leading('s0-r5'), headers))
    await scene.expectHeader('s0', 0)
    await view.rerender(scene.element(leading('s0-r5'), undefined))
    await waitFor(() => expect(scene.hasHeaderAt('s0', 0)).toBe(false), { timeout: 3000 })
    await view.rerender(scene.element(leading('s0-r5'), headers))
    await scene.expectHeader('s0', 0)
  })

  it('takes the pinned copy away when its row is removed', async () => {
    const scene = createScene()
    await render(scene.element(leading('s0-r5'), headers))
    await scene.expectHeader('s0', 0)
    scene.dataSource.removeItem(0)
    await waitFor(() => expect(scene.views('s0')).toHaveLength(0), { timeout: 3000 })
  })

  it('pins nothing in a horizontal list', async () => {
    const scene = createScene()
    const view = await render(scene.element(undefined, headers, true))
    await view.rerender(scene.element(leading('s1-r5'), headers, true))
    await settle()
    // A pinned copy would be a second view of a header.
    expect(scene.views('s0').length).toBeLessThanOrEqual(1)
    expect(scene.views('s1').length).toBeLessThanOrEqual(1)
  })

  it('pins only rows that are in the list', async () => {
    const scene = createScene()
    const missing: Sticky[] = [{ type: 'header', key: 'missing' }, { type: 'header', key: 's1' }]
    const view = await render(scene.element(leading('s0-r5'), missing))
    await settle()
    expect(scene.hasHeaderAt('s0', 0)).toBe(false)
    await view.rerender(scene.element(leading('s1-r5'), missing))
    await scene.expectHeader('s1', 0)
  })
})
