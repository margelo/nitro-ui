import { expect, test } from 'bun:test'
import type { ListItem } from '../src/components/List/ListDataSource'
import { List, ListDataSource, Text, listView, mount } from './listHarness'

type Types = { row: { title: string } }
const renderers = { row: ({ item }: { item: ListItem<Types> }) => <Text>{item.data.title}</Text> }

function createSource() {
  const source = new ListDataSource<Types>()
  source.replaceData([{ key: 'a', type: 'row', data: { title: 'A' }, height: 60 }])
  return source
}

test('edge callbacks receive the native distance and default to half a viewport', () => {
  const app = mount()
  const source = createSource()
  const starts: number[] = []
  const ends: number[] = []
  const onStartReached = (info: { distanceFromStart: number }) => { starts.push(info.distanceFromStart) }
  const onEndReached = (info: { distanceFromEnd: number }) => { ends.push(info.distanceFromEnd) }
  app.render(<List dataSource={source} renderers={renderers} onStartReached={onStartReached} onEndReached={onEndReached} />)
  const list = listView()
  expect(list.startReached?.threshold).toBe(0.5)
  expect(list.endReached?.threshold).toBe(0.5)
  list.startReached?.callback(12)
  list.endReached?.callback(34)
  expect(starts).toEqual([12])
  expect(ends).toEqual([34])
  app.unmount()
})

test('edge observers follow their props', () => {
  const app = mount()
  const source = createSource()
  const onEndReached = () => {}
  app.render(<List dataSource={source} renderers={renderers} onEndReached={onEndReached} onEndReachedThreshold={2} />)
  const list = listView()
  expect(list.startReached).toBeUndefined()
  const observer = list.endReached
  expect(observer?.threshold).toBe(2)
  // An unrelated render keeps the native observer.
  app.render(<List dataSource={source} renderers={renderers} onEndReached={onEndReached} onEndReachedThreshold={2} estimatedItemSize={60} />)
  expect(list.endReached).toBe(observer)
  app.render(<List dataSource={source} renderers={renderers} onEndReached={onEndReached} onEndReachedThreshold={0} />)
  expect(list.endReached?.threshold).toBe(0)
  app.render(<List dataSource={source} renderers={renderers} />)
  expect(list.endReached).toBeUndefined()
  app.unmount()
})
