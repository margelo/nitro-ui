import { expect, test } from 'bun:test'
import { Activity, StrictMode } from 'react'
import type { ListItem } from '../src/components/List/ListDataSource'
import { FakeListView, FakeView, List, ListDataSource, Text, created, mount, texts } from './listHarness'

type Types = { row: { title: string } }
const renderers = { row: ({ item }: { item: ListItem<Types> }) => <Text>{item.data.title}</Text> }

function source(prefix: string, count = 10) {
  const rows = new ListDataSource<Types>()
  const data: ListItem<Types>[] = Array.from({ length: count }, (_, index) => ({
    key: `${prefix}-${index}`, type: 'row', data: { title: `${prefix} ${index}` }, height: 60,
  }))
  rows.replaceData(data)
  return rows
}
function lists(): FakeListView[] {
  return created.filter((view): view is FakeListView => view instanceof FakeListView)
}
function latestList(): FakeListView {
  const list = lists().at(-1)
  if (list === undefined) throw new Error('Expected a native list')
  return list
}
function freshCells(count: number) {
  return Array.from({ length: count }, () => new FakeView('cell'))
}
function bind(list: FakeListView, contents: FakeView[]) {
  for (const [index, cell] of contents.entries()) list.requestCell(index, index, cell)
  return contents
}

test('probe: conditional removal under a staying parent, then remount and row removal', () => {
  const app = mount()
  const rows = source('A')
  const tree = (show: boolean) => <>{show ? <List dataSource={rows} renderers={renderers} /> : null}<Text>footer</Text></>
  app.render(tree(true))
  const first = latestList()
  const cells = bind(first, freshCells(3))
  app.render(tree(false))
  expect(app.root.children.includes(first)).toBe(false)
  expect(first.renderCell).toBeUndefined()
  expect(cells.map(texts)).toEqual([['A 0'], ['A 1'], ['A 2']])
  app.render(tree(true))
  const second = latestList()
  expect(second).not.toBe(first)
  const next = bind(second, freshCells(3))
  expect(next.map(texts)).toEqual([['A 0'], ['A 1'], ['A 2']])
  app.renderer.flushSync(() => rows.removeItem(1))
  expect(next.map(texts)).toEqual([['A 0'], [], ['A 2']])
  app.unmount()
})

for (const stable of [true, false]) {
  test(`probe: hide/show (stable element=${stable}) rebinding the same content views shows one row per cell`, () => {
    const app = mount()
    const rows = source('A')
    const element = <List dataSource={rows} renderers={renderers} />
    const render = (mode: 'visible' | 'hidden') => {
      app.render(<Activity mode={mode}>{stable ? element : <List dataSource={rows} renderers={renderers} />}</Activity>)
    }
    render('visible')
    const native = latestList()
    const cells = bind(native, freshCells(3))
    render('hidden')
    render('visible')
    app.renderer.flushSync(() => {})
    expect(native.cells.size).toBe(0)
    bind(native, cells)
    expect(cells.map(texts)).toEqual([['A 0'], ['A 1'], ['A 2']])
    app.renderer.flushSync(() => rows.removeItem(1))
    expect(cells.map(texts)).toEqual([['A 0'], [], ['A 2']])
    app.unmount()
    expect(cells.map(texts)).toEqual([['A 0'], [], ['A 2']])
  })
}

test('probe: StrictMode keeps row removal working and keeps rows on unmount', () => {
  const app = mount()
  const rows = source('A')
  app.render(<StrictMode><List dataSource={rows} renderers={renderers} /></StrictMode>)
  const native = latestList()
  const cells = bind(native, freshCells(3))
  expect(cells.map(texts)).toEqual([['A 0'], ['A 1'], ['A 2']])
  app.renderer.flushSync(() => rows.removeItem(1))
  expect(cells.map(texts)).toEqual([['A 0'], [], ['A 2']])
  app.unmount()
  expect(cells.map(texts)).toEqual([['A 0'], [], ['A 2']])
  expect(native.renderCell).toBeUndefined()
})

type Outer = { group: { name: string } }
function nested() {
  const innerSources = new Map([['g0', source('I0')], ['g1', source('I1')]])
  const outer = new ListDataSource<Outer>()
  outer.replaceData([
    { key: 'g0', type: 'group', data: { name: 'g0' }, height: 200 },
    { key: 'g1', type: 'group', data: { name: 'g1' }, height: 200 },
  ])
  const outerRenderers = {
    group: ({ item }: { item: ListItem<Outer> }) => {
      const inner = innerSources.get(item.data.name)
      if (inner === undefined) throw new Error('missing inner')
      return <List dataSource={inner} renderers={renderers} />
    },
  }
  const app = mount()
  app.render(<List dataSource={outer} renderers={outerRenderers} />)
  const outerList = lists()[0]
  if (outerList === undefined) throw new Error('no outer list')
  const outerCells = bind(outerList, freshCells(2))
  const inner = lists().filter(list => list !== outerList)
  expect(inner.length).toBe(2)
  const innerCells = inner.map(list => bind(list, freshCells(2)))
  return { app, outer, outerCells, innerCells }
}

test('probe: nested List keeps outer and inner rows when deleted', () => {
  const { app, outerCells, innerCells } = nested()
  expect(innerCells.map(cells => cells.map(texts))).toEqual([[['I0 0'], ['I0 1']], [['I1 0'], ['I1 1']]])
  app.unmount()
  expect(outerCells.map(cell => cell.children.length)).toEqual([1, 1])
  expect(innerCells.map(cells => cells.map(texts))).toEqual([[['I0 0'], ['I0 1']], [['I1 0'], ['I1 1']]])
})

test('probe: removing an outer row that holds an inner List takes it out of the outer cell', () => {
  const { app, outer, outerCells } = nested()
  app.renderer.flushSync(() => outer.removeItem(0))
  expect(outerCells.map(cell => cell.children.length)).toEqual([0, 1])
  app.unmount()
})
