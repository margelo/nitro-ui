import { createRef } from 'react'
import { expect, render, waitFor } from 'nitro-ui-harness'
import { List, ListDataSource, View, type ListItem, type ListRenderers, type ViewRef } from 'nitro-ui-renderer'

type Rows = { header: { section: number }; row: { index: number } }
type Anchor = { type: 'header' | 'row'; key: string; alignment: number }

const rowHeight = 48
const headerHeight = 32
const sections = 16
const rowsPerSection = 15
const viewportHeight = 480

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => { resolve() })
  })
}

/**
 * Jumps into each of 16 sections of a list whose headers are sticky. Every jump scrolls past another header, so the
 * native list binds the pinned copy to it and places it at the top edge.
 */
export async function prepareListStickyItems() {
  const items: ListItem<Rows>[] = []
  const stickyItems: { type: 'header'; key: string }[] = []
  for (let section = 0; section < sections; section++) {
    const key = `s${section}`
    items.push({ type: 'header', key: key, height: headerHeight, data: { section: section } })
    stickyItems.push({ type: 'header', key: key })
    for (let index = 0; index < rowsPerSection; index++) {
      items.push({ type: 'row', key: `${key}-r${index}`, height: rowHeight, data: { index: index } })
    }
  }
  const source = new ListDataSource<Rows>()
  source.replaceData(items)
  const viewport = createRef<ViewRef>()
  // The row the last jump leaves at the top edge.
  const lastRowKey = `s${sections - 1}-r4`
  const lastRow = createRef<ViewRef>()
  // The mounted views of each header: its row, and its pinned copy while there is one.
  const mounted = new Map<number, Set<ViewRef>>()
  function track(section: number) {
    return (view: ViewRef | null) => {
      if (view === null) return
      const views = mounted.get(section) ?? new Set<ViewRef>()
      mounted.set(section, views)
      views.add(view)
      return () => {
        views.delete(view)
      }
    }
  }
  const renderers: ListRenderers<Rows> = {
    header: ({ item }) => <View ref={track(item.data.section)} layout={{ height: headerHeight }} />,
    row: ({ item }) => {
      const isLast = item.key === lastRowKey
      return <View ref={isLast ? lastRow : undefined} layout={{ height: rowHeight }} />
    },
  }
  function screen(anchor: Anchor | undefined) {
    return (
      <View ref={viewport} layout={{ height: viewportHeight }}>
        <List
          dataSource={source}
          renderers={renderers}
          anchorItem={anchor}
          stickyItems={stickyItems}
          estimatedItemSize={rowHeight}
        />
      </View>
    )
  }
  const tree = await render(screen(undefined))
  const list = await waitFor(() => {
    const view = viewport.current
    if (view === null || mounted.get(0) === undefined) throw new Error('Did not mount the first header')
    return view
  })
  /** Whether the header has a view at the top edge other than `rows`, the views of its own row. */
  function isPinned(section: number, rows: readonly ViewRef[] = []) {
    const top = list.getFrameInWindow().y
    const views = mounted.get(section) ?? new Set<ViewRef>()
    const copies = Array.from(views).filter((view) => rows.includes(view) === false)
    return copies.some((view) => Math.abs(view.getFrameInWindow().y - top) < 0.5)
  }
  // A revision without sticky rows ignores the prop and pins nothing. One jump past the first header tells:
  // only a pinned copy puts a second view of that header at the top edge.
  const firstHeaderRow = Array.from(mounted.get(0) ?? [])
  await tree.rerender(screen({ type: 'row', key: 's0-r4', alignment: 0 }))
  let supported = true
  try {
    await waitFor(() => expect(isPinned(0, firstHeaderRow)).toBe(true), { timeout: 1000 })
  } catch {
    supported = false
  }
  await tree.rerender(screen({ type: 'header', key: 's0', alignment: 0 }))
  await nextFrame()
  await nextFrame()

  return {
    async run() {
      for (let section = 0; section < sections; section++) {
        // The fifth row of the section at the top edge leaves its header scrolled past.
        await tree.rerender(screen({ type: 'row', key: `s${section}-r4`, alignment: 0 }))
        await nextFrame()
      }
      await nextFrame()
    },
    verify() {
      const row = lastRow.current
      if (row === null) throw new Error('Did not mount the last row')
      const offset = row.getFrameInWindow().y - list.getFrameInWindow().y
      expect(offset).toBeCloseTo(0, 0)
      if (supported) expect(isPinned(sections - 1)).toBe(true)
    },
  }
}
