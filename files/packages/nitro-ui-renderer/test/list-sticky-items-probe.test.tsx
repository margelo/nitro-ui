import { expect, test } from 'bun:test'
import type { ListItem } from '../src/components/List/ListDataSource'
import { listItemId } from '../src/components/List/ListDataSource'
import { FakeListView, List, ListDataSource, Text, created, mount } from './listHarness'

type Types = { header: { title: string }; row: { title: string } }
const renderers = {
  header: ({ item }: { item: ListItem<Types, 'header'> }) => <Text>{item.data.title}</Text>,
  row: ({ item }: { item: ListItem<Types, 'row'> }) => <Text>{item.data.title}</Text>,
}

function lists(): FakeListView[] {
  return created.filter((view): view is FakeListView => view instanceof FakeListView)
}
function lastList(): FakeListView {
  const all = lists()
  const last = all[all.length - 1]
  if (last === undefined) throw new Error('no native list')
  return last
}
function makeSource(headerKey = 'a') {
  const source = new ListDataSource<Types>()
  source.replaceData([
    { key: headerKey, type: 'header', data: { title: 'A' }, height: 60 },
    { key: 'a-1', type: 'row', data: { title: 'A1' }, height: 60 },
    { key: 'b', type: 'header', data: { title: 'B' }, height: 60 },
  ])
  return source
}
const sticky = [{ type: 'header' as const, key: 'a' }, { type: 'header' as const, key: 'b' }]
const ids = [listItemId('header', 'a'), listItemId('header', 'b')]

test('PROBE new dataSource: the remounted native list gets the sticky ids', () => {
  const app = mount()
  app.render(<List dataSource={makeSource()} renderers={renderers} stickyItems={sticky} />)
  const first = lastList()
  expect(first.stickyItemIds).toEqual(ids)
  app.render(<List dataSource={makeSource()} renderers={renderers} stickyItems={sticky} />)
  const second = lastList()
  console.log('PROBE dataSource swap: native lists =', lists().length, 'new list ids =', JSON.stringify(second.stickyItemIds), 'updates =', second.stickyUpdates)
  expect(second).not.toBe(first)
  expect(second.stickyItemIds).toEqual(ids)
  app.unmount()
})

test('PROBE horizontal toggle back to vertical: the remounted native list gets the sticky ids', () => {
  const app = mount()
  const source = makeSource()
  app.render(<List dataSource={source} renderers={renderers} stickyItems={sticky} />)
  app.render(<List dataSource={source} renderers={renderers} stickyItems={sticky} horizontal />)
  app.render(<List dataSource={source} renderers={renderers} stickyItems={sticky} />)
  const last = lastList()
  console.log('PROBE axis toggle: native lists =', lists().length, 'last ids =', JSON.stringify(last.stickyItemIds))
  expect(lists().length).toBe(3)
  expect(last.stickyItemIds).toEqual(ids)
  app.unmount()
})

test('PROBE keys with quotes and backslashes map to snapshot ids', () => {
  const app = mount()
  const key = 'a"b\\c'
  const source = makeSource(key)
  app.render(<List dataSource={source} renderers={renderers} stickyItems={[{ type: 'header', key: key }]} />)
  const list = lastList()
  const descriptorIds = list.descriptors.map((d) => d.id)
  console.log('PROBE special key: sticky =', JSON.stringify(list.stickyItemIds), 'in snapshot =', descriptorIds.includes(list.stickyItemIds[0] ?? ''))
  expect(descriptorIds).toContain(list.stickyItemIds[0] ?? '')
  app.unmount()
})

test('PROBE reordering the sticky array sends a new update', () => {
  const app = mount()
  const source = makeSource()
  app.render(<List dataSource={source} renderers={renderers} stickyItems={sticky} />)
  app.render(<List dataSource={source} renderers={renderers} stickyItems={[...sticky].reverse()} />)
  const list = lastList()
  console.log('PROBE reorder: updates =', list.stickyUpdates, 'ids =', JSON.stringify(list.stickyItemIds))
  expect(list.stickyUpdates).toBe(2)
  app.unmount()
})
