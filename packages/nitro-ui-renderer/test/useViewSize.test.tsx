import { expect, test } from 'bun:test'
import { useViewSize } from '../src/hooks/useViewSize'
import type { Size } from '../src/specs/Size'
import { View, fakeView, mount } from './listHarness'

test('useViewSize tracks the attached ref and releases it on replacement, detach and unmount', () => {
  const tree = mount()
  const sizes: (Size | undefined)[] = []
  function Probe({ target }: { target?: string }) {
    const { ref, size } = useViewSize()
    sizes.push(size)
    return <View>{target !== undefined && <View key={target} ref={ref} />}</View>
  }

  tree.render(<Probe target="first" />)
  const parent = fakeView(tree.root.children[0])
  const first = fakeView(parent.children[0])
  expect(sizes).toEqual([undefined, { width: 320, height: 60 }])
  expect(first.sizeListeners.size).toBe(1)
  const [listener] = first.sizeListeners
  if (listener === undefined) throw new Error('Missing size listener')

  tree.render(<Probe target="first" />)
  const stillSubscribed = first.sizeListeners.has(listener)
  expect(stillSubscribed).toBe(true)
  expect(sizes[2]).toBe(sizes[1])
  const resized = { width: 120, height: 0 }
  tree.renderer.flushSync(() => listener(resized))
  const latest = sizes.at(-1)
  expect(latest).toEqual(resized)

  tree.render(<Probe target="second" />)
  const second = fakeView(parent.children[0])
  expect(first.sizeListeners.size).toBe(0)
  expect(second.sizeListeners.size).toBe(1)
  const replacement = sizes.at(-1)
  expect(replacement).toEqual({ width: 320, height: 60 })
  const renderCount = sizes.length
  tree.renderer.flushSync(() => listener(resized))
  expect(sizes.length).toBe(renderCount)

  tree.render(<Probe />)
  expect(second.sizeListeners.size).toBe(0)
  const detached = sizes.at(-1)
  expect(detached).toBeUndefined()
  tree.render(<Probe target="third" />)
  const third = fakeView(parent.children[0])
  expect(third.sizeListeners.size).toBe(1)
  tree.unmount()
  expect(third.sizeListeners.size).toBe(0)
})
