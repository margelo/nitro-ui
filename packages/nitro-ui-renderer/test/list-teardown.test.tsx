import { expect, test } from 'bun:test'
import { Activity } from 'react'
import type { ListItem } from '../src/components/List/ListDataSource'
import { FakeListView, FakeView, List, ListDataSource, Text, created, listView, mount, texts } from './listHarness'

type Types = { row: { title: string } }
const renderers = { row: ({ item }: { item: ListItem<Types> }) => <Text>{item.data.title}</Text> }

function source(prefix: string) {
  const rows = new ListDataSource<Types>()
  const data: ListItem<Types>[] = Array.from({ length: 10 }, (_, index) => ({
    key: `${prefix}-${index}`, type: 'row', data: { title: `${prefix} ${index}` }, height: 60,
  }))
  rows.replaceData(data)
  return rows
}

function latestList(): FakeListView {
  const lists = created.filter(view => view instanceof FakeListView)
  const list = lists.at(-1)
  if (list instanceof FakeListView) return list
  throw new Error('Expected a native list')
}

function bindCells(count: number) {
  const list = latestList()
  const cells = Array.from({ length: count }, () => new FakeView('cell'))
  for (const [index, cell] of cells.entries()) {
    list.requestCell(index, index, cell)
  }
  return cells
}

test('deleting a List keeps its rows in their cells and stops rendering', () => {
  const app = mount()
  app.render(<List dataSource={source('A')} renderers={renderers} />)
  const cells = bindCells(3)
  const list = listView()
  app.unmount()
  // A screen that animates the list out shows these rows until the list leaves the window.
  expect(cells.map(texts)).toEqual([['A 0'], ['A 1'], ['A 2']])
  expect(list.cells.size).toBe(3)
  expect(list.renderCell).toBeUndefined()
})

test('replacing the data source starts a new native list with only the new rows', () => {
  const app = mount()
  app.render(<List dataSource={source('A')} renderers={renderers} />)
  bindCells(3)
  const first = listView()
  app.render(<List dataSource={source('B')} renderers={renderers} />)
  const second = latestList()
  expect(second).not.toBe(first)
  expect(app.root.children).toEqual([second])
  expect(first.renderCell).toBeUndefined()
  const cells = bindCells(2)
  expect(cells.map(texts)).toEqual([['B 0'], ['B 1']])
  app.unmount()
})

test('removing a bound row takes it out of its cell', () => {
  const app = mount()
  const rows = source('A')
  app.render(<List dataSource={rows} renderers={renderers} />)
  const cells = bindCells(3)
  app.renderer.flushSync(() => rows.removeItem(1))
  expect(cells.map(texts)).toEqual([['A 0'], [], ['A 2']])
  app.unmount()
})

test('a List hidden and shown again takes its previous rows out of their cells', () => {
  const app = mount()
  const rows = source('A')
  function render(mode: 'visible' | 'hidden') {
    app.render(<Activity mode={mode}><List dataSource={rows} renderers={renderers} /></Activity>)
  }
  render('visible')
  const cells = bindCells(3)
  const list = latestList()
  render('hidden')
  render('visible')
  app.renderer.flushSync(() => {})
  // Showing the list again starts a new lifetime, so cells are requested again.
  expect(list.cells.size).toBe(0)
  expect(cells.map(texts)).toEqual([[], [], []])
  const next = bindCells(2)
  expect(next.map(texts)).toEqual([['A 0'], ['A 1']])
  app.unmount()
})
