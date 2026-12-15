import { expect, test } from 'bun:test'
import { createRef } from 'react'
import type { ListItem } from '../src/components/List/ListDataSource'
import type { ListRef } from '../src/components/List/List'
import { FakeListView, List, ListDataSource, Text, listView, mount } from './listHarness'

type Types = { row: { title: string } }
const scrollCalls: [string, number, boolean][] = []
;(FakeListView.prototype as unknown as { scrollToItemId: (id: string, a: number, an: boolean) => void }).scrollToItemId =
  function (id: string, alignment: number, animated: boolean) { scrollCalls.push([id, alignment, animated]) }

function row(index: number | string): ListItem<Types> {
  return { key: `row-${index}`, type: 'row', data: { title: `Row ${index}` }, height: 60 }
}

function setup() {
  scrollCalls.length = 0
  const app = mount()
  const source = new ListDataSource<Types>()
  source.replaceData(Array.from({ length: 20 }, (_, i) => row(i)))
  const ref = createRef<ListRef<Types>>()
  const renderers = { row: ({ item }: { item: ListItem<Types> }) => <Text>{item.data.title}</Text> }
  app.render(<List ref={ref} dataSource={source} renderers={renderers} />)
  const list = listView()
  return { app, source, ref, list }
}

function deferApplies(list: FakeListView) {
  const deferred: (() => void)[] = []
  const original = list.applySnapshot.bind(list)
  list.applySnapshot = (items, animated, render, onApplied) => {
    original(items, animated, render, () => { deferred.push(onApplied) })
  }
  return deferred
}

test('scrollToItem forwards id, alignment and animated with defaults', () => {
  const { app, ref, list } = setup()
  expect(ref.current).not.toBeNull()
  ref.current!.scrollToItem({ type: 'row', key: 'row-5', alignment: 0.5, animated: true })
  ref.current!.scrollToItem({ type: 'row', key: 'row-7' })
  expect(scrollCalls).toEqual([[list.descriptors[5]!.id, 0.5, true], [list.descriptors[7]!.id, 0, false]])
  app.unmount()
})

test('invalid alignment throws RangeError and sends nothing', () => {
  const { app, ref } = setup()
  for (const alignment of [-0.1, 1.1, Number.NaN, Number.POSITIVE_INFINITY]) {
    expect(() => ref.current!.scrollToItem({ type: 'row', key: 'row-1', alignment })).toThrow(RangeError)
  }
  expect(scrollCalls).toEqual([])
  app.unmount()
})

test('a scroll after an insert waits for native to apply the snapshot', () => {
  const { app, source, ref, list } = setup()
  const deferred = deferApplies(list)
  source.insertItem(0, row('new'))
  expect(deferred.length).toBe(1)
  ref.current!.scrollToItem({ type: 'row', key: 'row-new', animated: true })
  expect(scrollCalls).toEqual([])
  deferred.shift()!()
  expect(scrollCalls).toEqual([[list.descriptors[0]!.id, 0, true]])
  app.unmount()
})

test('a newer request supersedes a waiting one, across a queued snapshot', () => {
  const { app, source, ref, list } = setup()
  const deferred = deferApplies(list)
  source.insertItem(0, row('a'))
  ref.current!.scrollToItem({ type: 'row', key: 'row-a' })
  // Second snapshot queues while the first is applying.
  source.insertItem(0, row('b'))
  ref.current!.scrollToItem({ type: 'row', key: 'row-b', alignment: 1 })
  expect(deferred.length).toBe(1)
  deferred.shift()!()
  // First snapshot applied, but request belongs to the second revision.
  expect(scrollCalls).toEqual([])
  expect(deferred.length).toBe(1)
  deferred.shift()!()
  expect(scrollCalls).toEqual([[list.descriptors[0]!.id, 1, false]])
  // With nothing pending, requests go straight through.
  ref.current!.scrollToItem({ type: 'row', key: 'row-a' })
  expect(scrollCalls.length).toBe(2)
  expect(scrollCalls[1]).toEqual([list.descriptors[1]!.id, 0, false])
  app.unmount()
})

test('a scroll waiting for a snapshot is dropped on unmount and a stale handle is a no-op', () => {
  const { app, source, ref, list } = setup()
  const deferred = deferApplies(list)
  const handle = ref.current!
  source.insertItem(0, row('x'))
  handle.scrollToItem({ type: 'row', key: 'row-x' })
  app.unmount()
  for (const done of deferred) done()
  handle.scrollToItem({ type: 'row', key: 'row-1' })
  expect(scrollCalls).toEqual([])
})
