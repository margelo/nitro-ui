import { expect, test } from 'bun:test'
import type { ListItem } from '../src/components/List/ListDataSource'
import { listItemId } from '../src/components/List/ListDataSource'
import { List, ListDataSource, Text, listView, mount } from './listHarness'

type Types = { header: { title: string }; row: { title: string } }
const renderers = {
  header: ({ item }: { item: ListItem<Types, 'header'> }) => <Text>{item.data.title}</Text>,
  row: ({ item }: { item: ListItem<Types, 'row'> }) => <Text>{item.data.title}</Text>,
}

test('sticky items reach the native list as snapshot identifiers', () => {
  const app = mount()
  const source = new ListDataSource<Types>()
  source.replaceData([
    { key: 'a', type: 'header', data: { title: 'A' }, height: 60 },
    { key: 'a-1', type: 'row', data: { title: 'A1' }, height: 60 },
    { key: 'b', type: 'header', data: { title: 'B' }, height: 60 },
  ])
  const headerA = listItemId('header', 'a')
  const headerB = listItemId('header', 'b')
  app.render(<List dataSource={source} renderers={renderers} stickyItems={[{ type: 'header', key: 'a' }]} />)
  const list = listView()
  expect(list.stickyItemIds).toEqual([headerA])
  expect(list.stickyUpdates).toBe(1)
  // A new array with the same rows is not sent again.
  app.render(<List dataSource={source} renderers={renderers} stickyItems={[{ type: 'header', key: 'a' }]} />)
  expect(list.stickyUpdates).toBe(1)
  app.render(<List dataSource={source} renderers={renderers} stickyItems={[{ type: 'header', key: 'a' }, { type: 'header', key: 'b' }]} />)
  expect(list.stickyItemIds).toEqual([headerA, headerB])
  app.render(<List dataSource={source} renderers={renderers} />)
  expect(list.stickyItemIds).toEqual([])
  expect(list.stickyUpdates).toBe(3)
  app.unmount()
})
