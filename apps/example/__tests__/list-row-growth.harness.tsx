import { useSyncExternalStore, type ReactElement } from 'react'
import { describe, expect, it, render, waitFor } from 'nitro-ui-harness'
import { createListDataSource, List, Text, View, type ListItem, type ListRenderers, type ViewRef } from 'nitro-ui-renderer'

// A List row whose content changes size after layout must get a slot of its new size, and the rows after it must
// move. The rows here read their extra lines from a store outside the data source, as row-local state does, so a
// change sends no snapshot to native: the list learns about it only from the row's own layout. iOS used to keep the
// size UICollectionViewFlowLayout cached for a self-sized cell, so a row growing on every frame or a reused cell
// could keep a stale height.

// 20 and 60 points are whole pixels at every common density, so slots and heights compare exactly.
const rowHeight = 60
const lineHeight = 20
const itemCount = 60
const viewportHeight = 600

type RowTypes = { row: { index: number } }

/** The rows of one rendered list, and the store their extra lines come from. */
interface Scene {
  readonly element: (anchor?: { type: 'row'; key: string; alignment: number }) => ReactElement
  /** Adds lines to rows, in one React commit. */
  readonly grow: (changes: Record<number, number>) => void
  /** Rows bound on screen, in the order they were bound. */
  readonly bound: number[]
  /** Rows whose slot does not match their content, or that do not start where the row before them ends. */
  readonly misplacedRows: () => string[]
}

function createScene(): Scene {
  const extraLines = new Map<number, number>()
  const listeners = new Set<() => void>()
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
  const views = new Map<number, ViewRef>()
  const bound: number[] = []
  let viewport: ViewRef | undefined

  const expectedHeight = (index: number) => rowHeight + (extraLines.get(index) ?? 0) * lineHeight

  function Row({ index }: { index: number }) {
    const lines = useSyncExternalStore(subscribe, () => extraLines.get(index) ?? 0)
    return (
      <View
        // A new function each render, so a reused cell registers under the row it now shows.
        ref={(view) => {
          if (view === null) return
          views.set(index, view)
          bound.push(index)
          return () => {
            if (views.get(index) === view) views.delete(index)
          }
        }}
        layout={{ height: rowHeight + lines * lineHeight }}
        style={{ background: index % 2 === 0 ? 0xdde6f5ff : 0xf5e6ddff }}
      >
        <Text>{`row ${index}`}</Text>
      </View>
    )
  }

  const items: readonly ListItem<RowTypes>[] = Array.from({ length: itemCount }, (_, index) => ({
    key: `${index}`,
    type: 'row',
    data: { index: index },
  }))
  const renderers: ListRenderers<RowTypes> = {
    row: ({ item }) => <Row index={item.data.index} />,
  }
  const dataSource = createListDataSource<RowTypes>()
  dataSource.replaceData(items)

  return {
    element: (anchor) => (
      <View
        ref={(view) => {
          if (view !== null) viewport = view
        }}
        layout={{ height: viewportHeight }}
      >
        <List dataSource={dataSource} renderers={renderers} estimatedItemSize={rowHeight} anchorItem={anchor} />
      </View>
    ),
    grow: (changes) => {
      for (const [index, lines] of Object.entries(changes)) {
        extraLines.set(Number(index), (extraLines.get(Number(index)) ?? 0) + lines)
      }
      for (const listener of listeners) listener()
    },
    bound: bound,
    misplacedRows: () => {
      if (viewport === undefined) return ['the list has not mounted']
      const bounds = viewport.getFrameInWindow()
      // Rows fully inside the viewport. Cells parked off screen for reuse fall outside it.
      const rows = [...views.entries()]
        .map(([index, view]) => ({ index: index, frame: view.getFrameInWindow() }))
        .filter(({ frame }) => frame.height > 0 && frame.y >= bounds.y - 0.5 && frame.y + frame.height <= bounds.y + bounds.height + 0.5)
        .sort((a, b) => a.index - b.index)
      if (rows.length < 3) return [`only ${rows.length} rows are on screen`]
      const problems: string[] = []
      rows.forEach(({ index, frame }, position) => {
        if (Math.abs(frame.height - expectedHeight(index)) > 0.5) {
          problems.push(`row ${index} is ${frame.height} tall, not ${expectedHeight(index)}`)
        }
        const previous = rows[position - 1]
        if (previous !== undefined && previous.index === index - 1) {
          const previousBottom = previous.frame.y + previous.frame.height
          if (Math.abs(frame.y - previousBottom) > 0.5) problems.push(`row ${index} starts at ${frame.y}, not ${previousBottom}`)
        }
      })
      return problems
    },
  }
}

async function expectRowsInPlace(scene: Scene) {
  await waitFor(() => expect(scene.misplacedRows()).toEqual([]), { timeout: 2000 })
}

/** About one frame. A timer, not requestAnimationFrame, so React commits land at any point of a native frame. */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 16))
}

describe('List rows that change size after layout', () => {
  it('lays out every visible row to its content', async () => {
    const scene = createScene()
    await render(scene.element())
    await expectRowsInPlace(scene)
  })

  it('moves the rows below a row that grows', async () => {
    const scene = createScene()
    await render(scene.element())
    await expectRowsInPlace(scene)
    scene.grow({ 3: 4 })
    await expectRowsInPlace(scene)
  })

  it('moves the rows below a row that shrinks', async () => {
    const scene = createScene()
    await render(scene.element())
    scene.grow({ 2: 5 })
    await expectRowsInPlace(scene)
    scene.grow({ 2: -5 })
    await expectRowsInPlace(scene)
  })

  it('lays out several rows that change in one commit', async () => {
    const scene = createScene()
    await render(scene.element())
    await expectRowsInPlace(scene)
    scene.grow({ 1: 2, 4: 3, 6: 5 })
    await expectRowsInPlace(scene)
  })

  it('keeps up with a row that grows on every frame', async () => {
    const scene = createScene()
    await render(scene.element())
    await expectRowsInPlace(scene)
    for (let frame = 0; frame < 20; frame++) {
      scene.grow({ 2: 1 })
      await nextFrame()
    }
    await expectRowsInPlace(scene)
  })

  it('keeps up with neighbouring rows that grow on alternate frames', async () => {
    const scene = createScene()
    await render(scene.element())
    await expectRowsInPlace(scene)
    for (let frame = 0; frame < 20; frame++) {
      scene.grow({ [frame % 2 === 0 ? 2 : 3]: 1 })
      await nextFrame()
    }
    await expectRowsInPlace(scene)
  })

  it('gives a reused cell the size of the row it shows next', async () => {
    const scene = createScene()
    const view = await render(scene.element())
    await expectRowsInPlace(scene)
    // Rows near the top grow, then their cells are reused for rows further down that did not.
    scene.grow({ 0: 2, 1: 3, 2: 2, 3: 4 })
    await expectRowsInPlace(scene)
    await view.rerender(scene.element({ type: 'row', key: '30', alignment: 0 }))
    await expectRowsInPlace(scene)
    // And back: the rows that grew get their grown slots again.
    await view.rerender(scene.element({ type: 'row', key: '0', alignment: 0 }))
    await expectRowsInPlace(scene)
  })

  it('lays out rows that grow after the list scrolls', async () => {
    const scene = createScene()
    const view = await render(scene.element({ type: 'row', key: '20', alignment: 0 }))
    await expectRowsInPlace(scene)
    const visible = scene.bound.slice(-4)
    scene.grow(Object.fromEntries(visible.map((index) => [index, 2])))
    await expectRowsInPlace(scene)
    await view.rerender(scene.element({ type: 'row', key: '40', alignment: 0 }))
    await expectRowsInPlace(scene)
  })
})
