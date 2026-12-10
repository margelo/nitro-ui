import { createRef, type RefObject } from 'react'
import { expect, render } from 'nitro-ui-harness'
import { View, type Frame, type ViewRef } from 'nitro-ui-renderer'

type LayoutRow = {
  key: number
  view: RefObject<ViewRef | null>
  frames: Frame[]
  onLayout: (frame: Frame) => void
}

const revisions = 31

function widthOf(row: number, revision: number) {
  return 100 + ((row + revision) % 8) * 8
}

function LayoutRows({ rows, revision }: { rows: LayoutRow[]; revision: number }) {
  return (
    <View>
      {rows.map((row) => (
        <View
          key={row.key}
          ref={row.view}
          layout={{ width: widthOf(row.key, revision), height: 8 }}
          onLayout={row.onLayout}
        />
      ))}
    </View>
  )
}

// Each update resizes every row, so each layout pass reports a new frame for each of them.
export async function prepareLayoutEvents() {
  const rows = Array.from({ length: 64 }, (_, index) => {
    const frames: Frame[] = []
    return {
      key: index,
      view: createRef<ViewRef>(),
      frames: frames,
      onLayout: (frame: Frame) => {
        frames.push(frame)
      },
    }
  })
  const tree = await render(<LayoutRows rows={rows} revision={0} />)
  await Promise.resolve()
  for (const row of rows) {
    expect(row.frames.length).toBe(1)
    row.frames.length = 0
  }

  return {
    async run() {
      // The commit queues the layout events before the render promise settles, so they run in the window.
      for (let revision = 1; revision <= revisions; revision++) {
        await tree.rerender(<LayoutRows rows={rows} revision={revision} />)
      }
    },
    verify() {
      for (const row of rows) {
        const view = row.view.current
        if (view === null) throw new Error(`Missing view for row ${row.key}`)
        expect(row.frames.length).toBe(revisions)
        expect(row.frames.at(-1)).toEqual(view.getFrame())
      }
    },
  }
}
