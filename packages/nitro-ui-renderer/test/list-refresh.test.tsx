import { expect, test } from 'bun:test'
import { useState } from 'react'
import type { ListItem } from '../src/components/List/ListDataSource'
import { List, ListDataSource, Text, listView, mount } from './listHarness'

type Types = { row: { title: string } }
const renderers = { row: ({ item }: { item: ListItem<Types> }) => <Text>{item.data.title}</Text> }

/** Mounts a List whose `onRefresh` runs `refresh` with the screen's `setRefreshing`. */
function setup(refresh: (setRefreshing: (value: boolean) => void) => void) {
  const app = mount()
  const source = new ListDataSource<Types>()
  source.replaceData([{ key: 'a', type: 'row', data: { title: 'A' }, height: 60 }])
  let setRefreshingFromTest: (value: boolean) => void = () => {}
  function Screen() {
    const [refreshing, setRefreshing] = useState(false)
    setRefreshingFromTest = setRefreshing
    const refreshControl = { refreshing: refreshing, onRefresh: () => refresh(setRefreshing) }
    return <List dataSource={source} renderers={renderers} refreshControl={refreshControl} />
  }
  app.render(<Screen />)
  return { list: listView(), setRefreshing: (value: boolean) => setRefreshingFromTest(value) }
}

// A native callback runs outside React, so its state updates commit on a later task.
const settle = () => new Promise((resolve) => setTimeout(resolve, 10))

test('a refresh that returns without setting refreshing hides the pulled indicator', async () => {
  const { list } = setup(() => {})
  list.pull()
  await settle()
  expect(list.refreshing).toBe(false)
})

test('a refresh that sets refreshing to true and back before React commits hides the indicator', async () => {
  const { list } = setup((setRefreshing) => {
    setRefreshing(true)
    setRefreshing(false)
  })
  list.pull()
  await settle()
  expect(list.refreshing).toBe(false)
})

test('a refresh that keeps refreshing true shows the indicator until it finishes', async () => {
  const { list, setRefreshing } = setup((set) => set(true))
  list.pull()
  await settle()
  expect(list.refreshing).toBe(true)
  setRefreshing(false)
  await settle()
  expect(list.refreshing).toBe(false)
})
