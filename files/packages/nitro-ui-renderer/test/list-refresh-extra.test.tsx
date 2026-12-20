import { expect, test } from 'bun:test'
import { useCallback, useMemo, useState } from 'react'
import type { ListItem } from '../src/components/List/ListDataSource'
import { FakeListView, List, ListDataSource, Text, listView, mount } from './listHarness'

// Track the indicator independently of the PR's harness changes, so this file runs on base and head.
const shown = new WeakMap<object, boolean>()
const setCalls = new WeakMap<object, number>()
const proto = FakeListView.prototype as unknown as {
  setRefreshControl: (...args: unknown[]) => void
  clearRefreshControl: () => void
}
const origSet = proto.setRefreshControl
proto.setRefreshControl = function (this: object, ...args: unknown[]) {
  origSet.apply(this, args)
  shown.set(this, args[1] === true)
  setCalls.set(this, (setCalls.get(this) ?? 0) + 1)
}
const origClear = proto.clearRefreshControl
proto.clearRefreshControl = function (this: object) {
  origClear.call(this)
  shown.set(this, false)
}
function pull(list: FakeListView) {
  // UIRefreshControl / SwipeRefreshLayout show the indicator, then call onRefresh.
  shown.set(list, true)
  list.refreshCallback?.()
}

type Types = { row: { title: string } }
const renderers = { row: ({ item }: { item: ListItem<Types> }) => <Text>{item.data.title}</Text> }
function source() {
  const s = new ListDataSource<Types>()
  s.replaceData([{ key: 'a', type: 'row', data: { title: 'A' }, height: 60 }])
  return s
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 30))

test('stable useCallback/useMemo refreshControl: sync true then false hides indicator', async () => {
  const app = mount()
  const data = source()
  function Screen() {
    const [refreshing, setRefreshing] = useState(false)
    const onRefresh = useCallback(() => { setRefreshing(true); setRefreshing(false) }, [])
    const rc = useMemo(() => ({ refreshing: refreshing, onRefresh: onRefresh }), [refreshing, onRefresh])
    return <List dataSource={data} renderers={renderers} refreshControl={rc} />
  }
  app.render(<Screen />)
  const list = listView()
  pull(list)
  await settle()
  expect(shown.get(list)).toBe(false)
  pull(list)
  await settle()
  expect(shown.get(list)).toBe(false)
  app.unmount()
})

const constantCalls = { count: 0 }
const constantControl = { refreshing: false, onRefresh: () => { constantCalls.count += 1 } }

test('module-constant refreshControl with early-return onRefresh hides indicator on repeated pulls', async () => {
  const app = mount()
  const data = source()
  app.render(<List dataSource={data} renderers={renderers} refreshControl={constantControl} />)
  const list = listView()
  pull(list)
  await settle()
  expect(constantCalls.count).toBe(1)
  expect(shown.get(list)).toBe(false)
  pull(list)
  await settle()
  expect(constantCalls.count).toBe(2)
  expect(shown.get(list)).toBe(false)
  pull(list)
  await settle()
  expect(constantCalls.count).toBe(3)
  expect(shown.get(list)).toBe(false)
  app.unmount()
})

test('after a long refresh completes, a later early-return pull still hides indicator', async () => {
  const app = mount()
  const data = source()
  const state = { mode: 'long' as 'long' | 'early' }
  let setFromTest: (value: boolean) => void = () => {}
  function Screen() {
    const [refreshing, setRefreshing] = useState(false)
    setFromTest = setRefreshing
    const onRefresh = useCallback(() => { if (state.mode === 'long') setRefreshing(true) }, [])
    const rc = useMemo(() => ({ refreshing: refreshing, onRefresh: onRefresh }), [refreshing, onRefresh])
    return <List dataSource={data} renderers={renderers} refreshControl={rc} />
  }
  app.render(<Screen />)
  const list = listView()
  pull(list)
  await settle()
  expect(shown.get(list)).toBe(true)
  setFromTest(false)
  await settle()
  expect(shown.get(list)).toBe(false)
  state.mode = 'early'
  pull(list)
  await settle()
  expect(shown.get(list)).toBe(false)
  app.unmount()
})

test('removing refreshControl after pulls clears it; re-adding applies refreshing', async () => {
  const app = mount()
  const data = source()
  app.render(<List dataSource={data} renderers={renderers} refreshControl={constantControl} />)
  const list = listView()
  pull(list)
  await settle()
  app.render(<List dataSource={data} renderers={renderers} />)
  expect(list.refreshCallback).toBeUndefined()
  app.render(<List dataSource={data} renderers={renderers} refreshControl={constantControl} />)
  expect(list.refreshCallback).toBeDefined()
  expect(shown.get(list)).toBe(false)
  pull(list)
  await settle()
  expect(shown.get(list)).toBe(false)
  app.unmount()
})
