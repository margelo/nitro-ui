import { useLayoutEffect, useState } from 'react'
import { describe, expect, fn, it, render, waitFor } from 'nitro-ui-harness'
import { createListDataSource, List, Text, View, type Frame, type ListItem, type ListRenderers, type ViewRef } from 'nitro-ui-renderer'

// onLayout reports a view's frame after the layout pass that first places it and after each one that changes it.
// The frame is in the parent's coordinates, like getFrame(), and arrives after the commit that caused the layout.
//
// To show that no event fired, a test commits a layout change to a sentinel view with its own onLayout and waits for
// that report. Every listener's frame is checked in the same pass, so a missing call is final by then.

/** Android places views on whole pixels, so its frames can be off by part of a pixel. */
function expectFrame(actual: Frame | undefined, expected: Frame) {
  expect(actual).toEqual({
    x: expect.closeTo(expected.x, 0),
    y: expect.closeTo(expected.y, 0),
    width: expect.closeTo(expected.width, 0),
    height: expect.closeTo(expected.height, 0),
  })
}

function layoutListener() {
  return fn((_frame: Frame) => {})
}

interface BoxProps {
  width: number
  onLayout?: (frame: Frame) => void
  scale?: number
  background?: number
  sentinelHeight?: number
  onSentinelLayout?: (frame: Frame) => void
  viewRef?: { current: ViewRef | null }
}

/** A 50 pt tall box at (30, 20) in its padded parent, and a sentinel view below it. */
function Box({ width, onLayout, scale, background, sentinelHeight, onSentinelLayout, viewRef }: BoxProps) {
  return (
    <View layout={{ padding: 20 }}>
      <View
        ref={(view) => {
          if (viewRef !== undefined) viewRef.current = view
        }}
        layout={{ width: width, height: 50, marginLeft: 10 }}
        style={{ scale: scale, background: background ?? 0x2454bfff }}
        onLayout={onLayout}
      />
      <View layout={{ height: sentinelHeight ?? 10 }} onLayout={onSentinelLayout} />
    </View>
  )
}

describe('View onLayout - when it fires', () => {
  it('reports the frame after the first layout, as getFrame() returns it', async () => {
    const onLayout = layoutListener()
    const viewRef: { current: ViewRef | null } = { current: null }
    await render(<Box width={100} onLayout={onLayout} viewRef={viewRef} />)
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(1))
    expectFrame(onLayout.mock.calls[0]?.[0], { x: 30, y: 20, width: 100, height: 50 })
    expect(onLayout.mock.calls[0]?.[0]).toEqual(viewRef.current?.getFrame())
  })

  it('reports a change of size', async () => {
    const onLayout = layoutListener()
    const view = await render(<Box width={100} onLayout={onLayout} />)
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(1))
    await view.rerender(<Box width={160} onLayout={onLayout} />)
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(2))
    expectFrame(onLayout.mock.calls[1]?.[0], { x: 30, y: 20, width: 160, height: 50 })
  })

  it('reports a move caused by a sibling, with an unchanged size', async () => {
    const onLayout = layoutListener()
    const Column = ({ top }: { top: number }) => (
      <View>
        <View layout={{ height: top }} />
        <View layout={{ height: 30 }} onLayout={onLayout} />
      </View>
    )
    const view = await render(<Column top={10} />)
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(1))
    await view.rerender(<Column top={40} />)
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(2))
    expectFrame(onLayout.mock.calls[1]?.[0], { x: 0, y: 40, width: onLayout.mock.calls[0]?.[0]?.width ?? 0, height: 30 })
  })

  it('reports a frame relative to the parent, not the window', async () => {
    const onLayout = layoutListener()
    await render(
      <View layout={{ padding: 50 }}>
        <View layout={{ padding: 7 }}>
          <View layout={{ width: 10, height: 10 }} onLayout={onLayout} />
        </View>
      </View>,
    )
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(1))
    expectFrame(onLayout.mock.calls[0]?.[0], { x: 7, y: 7, width: 10, height: 10 })
  })

  it('reports nothing for a commit that changes no layout', async () => {
    const onLayout = layoutListener()
    const onSentinel = layoutListener()
    const view = await render(<Box width={100} onLayout={onLayout} onSentinelLayout={onSentinel} />)
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(1))
    await view.rerender(<Box width={100} onLayout={onLayout} onSentinelLayout={onSentinel} background={0xff3b30ff} />)
    await view.rerender(<Box width={100} onLayout={onLayout} onSentinelLayout={onSentinel} sentinelHeight={20} />)
    await waitFor(() => expect(onSentinel).toHaveBeenCalledTimes(2))
    expect(onLayout).toHaveBeenCalledTimes(1)
  })

  it('reports nothing for a transform, which leaves the frame as it was', async () => {
    const onLayout = layoutListener()
    const onSentinel = layoutListener()
    const view = await render(<Box width={100} onLayout={onLayout} onSentinelLayout={onSentinel} />)
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(1))
    await view.rerender(<Box width={100} onLayout={onLayout} onSentinelLayout={onSentinel} scale={2} sentinelHeight={20} />)
    await waitFor(() => expect(onSentinel).toHaveBeenCalledTimes(2))
    expect(onLayout).toHaveBeenCalledTimes(1)
  })

  it('arrives after the commit, so a listener can set state', async () => {
    const onCount = fn((_count: number) => {})
    function Bars() {
      const [width, setWidth] = useState(0)
      const count = Math.floor(width / 40)
      onCount(count)
      return <View layout={{ marginHorizontal: 21, height: 10 }} onLayout={(frame) => setWidth(frame.width)} />
    }
    await render(
      <View layout={{ width: 362 }}>
        <Bars />
      </View>,
    )
    // 362 - 2 × 21 = 320, room for 8 bars of 40.
    await waitFor(() => expect(onCount.mock.calls.at(-1)?.[0]).toBe(8))
  })

  it('renders state set in onLayout before the next frame', async () => {
    // Counts animation frames. A frame between the first commit and the one onLayout causes would show the layout
    // from before onLayout ran.
    let frames = 0
    let isCounting = true
    const countFrame = () => {
      frames++
      if (isCounting) requestAnimationFrame(countFrame)
    }
    requestAnimationFrame(countFrame)
    await waitFor(() => expect(frames).toBeGreaterThan(1))

    const framesBetweenCommits: number[] = []
    for (let run = 0; run < 10; run++) {
      const commits: number[] = []
      function SizedFromLayout() {
        const [width, setWidth] = useState(0)
        useLayoutEffect(() => {
          commits.push(frames)
        }, [width])
        // Enough rows that the commit takes a noticeable part of a frame.
        return (
          <View layout={{ width: 200 }} onLayout={(frame) => setWidth(frame.width)}>
            {Array.from({ length: 300 }, (_, index) => (
              <View key={index} layout={{ width: width / 2, height: 1 }} />
            ))}
          </View>
        )
      }
      await render(<SizedFromLayout key={run} />)
      await waitFor(() => expect(commits).toHaveLength(2))
      framesBetweenCommits.push((commits[1] ?? 0) - (commits[0] ?? 0))
    }
    isCounting = false
    expect(framesBetweenCommits).toEqual(Array.from({ length: 10 }, () => 0))
  })

  it('settles when a listener resizes its own view', async () => {
    const onLayout = layoutListener()
    function Square() {
      const [height, setHeight] = useState(10)
      return (
        <View layout={{ width: 120 }}>
          <View
            layout={{ height: height }}
            onLayout={(frame) => {
              onLayout(frame)
              setHeight(frame.width / 2)
            }}
          />
        </View>
      )
    }
    await render(<Square />)
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(2))
    expectFrame(onLayout.mock.calls[1]?.[0], { x: 0, y: 0, width: 120, height: 60 })
  })
})

describe('View onLayout - subscribing', () => {
  it('keeps the last frame when the listener changes, so it does not report again', async () => {
    const first = layoutListener()
    const second = layoutListener()
    const onSentinel = layoutListener()
    const view = await render(<Box width={100} onLayout={first} onSentinelLayout={onSentinel} />)
    await waitFor(() => expect(first).toHaveBeenCalledTimes(1))
    await view.rerender(<Box width={100} onLayout={second} onSentinelLayout={onSentinel} sentinelHeight={20} />)
    await waitFor(() => expect(onSentinel).toHaveBeenCalledTimes(2))
    expect(second).not.toHaveBeenCalled()
    await view.rerender(<Box width={140} onLayout={second} onSentinelLayout={onSentinel} sentinelHeight={20} />)
    await waitFor(() => expect(second).toHaveBeenCalledTimes(1))
    expect(first).toHaveBeenCalledTimes(1)
  })

  it('stops when the prop is removed, and reports the current frame when it comes back', async () => {
    const onLayout = layoutListener()
    const onSentinel = layoutListener()
    const view = await render(<Box width={100} onLayout={onLayout} onSentinelLayout={onSentinel} />)
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(1))
    await view.rerender(<Box width={120} onSentinelLayout={onSentinel} sentinelHeight={20} />)
    await waitFor(() => expect(onSentinel).toHaveBeenCalledTimes(2))
    expect(onLayout).toHaveBeenCalledTimes(1)
    await view.rerender(<Box width={120} onLayout={onLayout} onSentinelLayout={onSentinel} sentinelHeight={20} />)
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(2))
    expectFrame(onLayout.mock.calls[1]?.[0], { x: 30, y: 20, width: 120, height: 50 })
  })

  it('stops after the view unmounts', async () => {
    const onLayout = layoutListener()
    const onSentinel = layoutListener()
    const Scene = ({ showBox }: { showBox: boolean }) => (
      <View>
        {showBox ? <View layout={{ height: 30 }} onLayout={onLayout} /> : null}
        <View layout={{ height: 10 }} onLayout={onSentinel} />
      </View>
    )
    const view = await render(<Scene showBox />)
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(1))
    await view.rerender(<Scene showBox={false} />)
    // The sentinel moves up into the removed view's place.
    await waitFor(() => expect(onSentinel).toHaveBeenCalledTimes(2))
    expect(onLayout).toHaveBeenCalledTimes(1)
  })

  it('reports every subscribed view from one layout pass', async () => {
    const first = layoutListener()
    const second = layoutListener()
    await render(
      <View>
        <View layout={{ height: 10 }} onLayout={first} />
        <View layout={{ height: 20 }} onLayout={second} />
      </View>,
    )
    await waitFor(() => {
      expect(first).toHaveBeenCalledTimes(1)
      expect(second).toHaveBeenCalledTimes(1)
    })
    expect(second.mock.calls[0]?.[0]?.y).toBeCloseTo(10, 0)
  })
})

describe('onLayout on other views', () => {
  it('reports a Text frame', async () => {
    const onLayout = layoutListener()
    await render(
      <View layout={{ width: 362 }}>
        <Text onLayout={onLayout}>label</Text>
      </View>,
    )
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(1))
    expect(onLayout.mock.calls[0]?.[0]?.width).toBeCloseTo(362, 0)
    expect(onLayout.mock.calls[0]?.[0]?.height ?? 0).toBeGreaterThan(0)
  })

  it('reports a Text that grows with its content', async () => {
    const onLayout = layoutListener()
    const view = await render(
      <View layout={{ width: 200, alignItems: 'flex-start' }}>
        <Text onLayout={onLayout}>a</Text>
      </View>,
    )
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(1))
    await view.rerender(
      <View layout={{ width: 200, alignItems: 'flex-start' }}>
        <Text onLayout={onLayout}>a longer label</Text>
      </View>,
    )
    await waitFor(() => expect(onLayout).toHaveBeenCalledTimes(2))
    expect(onLayout.mock.calls[1]?.[0]?.width ?? 0).toBeGreaterThan(onLayout.mock.calls[0]?.[0]?.width ?? 0)
  })

  it('reports views inside List rows, relative to the row', async () => {
    type RowTypes = { row: { index: number } }
    const onLayout = fn((_index: number, _frame: Frame) => {})
    const items: ListItem<RowTypes>[] = [0, 1, 2].map((index) => ({ key: `${index}`, type: 'row', data: { index: index } }))
    const renderers: ListRenderers<RowTypes> = {
      row: ({ item }) => (
        <View layout={{ height: 60, padding: 5 }}>
          <View layout={{ height: 20 }} onLayout={(frame) => onLayout(item.data.index, frame)} />
        </View>
      ),
    }
    const dataSource = createListDataSource<RowTypes>()
    dataSource.replaceData(items)
    await render(<List dataSource={dataSource} renderers={renderers} estimatedItemSize={60} layout={{ flex: 0, height: 300 }} />)
    await waitFor(() => expect(new Set(onLayout.mock.calls.map(([index]) => index))).toEqual(new Set([0, 1, 2])))
    for (const [, frame] of onLayout.mock.calls) {
      expect({ x: frame.x, y: frame.y, height: frame.height }).toEqual({
        x: expect.closeTo(5, 0),
        y: expect.closeTo(5, 0),
        height: expect.closeTo(20, 0),
      })
    }
  })
})
