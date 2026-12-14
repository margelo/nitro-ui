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

test('probe: native setter calls, callback replacement, removal and re-add', () => {
  const app = mount()
  const source = createSource()
  const first: number[] = []
  const second: number[] = []
  const cbA = (info: { distanceFromEnd: number }) => { first.push(info.distanceFromEnd) }
  const cbB = (info: { distanceFromEnd: number }) => { second.push(info.distanceFromEnd) }
  app.render(<List dataSource={source} renderers={renderers} onEndReached={cbA} />)
  const list = listView()
  const calls: Array<{ threshold: number; defined: boolean }> = []
  const original = list.setOnEndReached.bind(list)
  list.setOnEndReached = (threshold: number, callback: ((distance: number) => void) | undefined) => {
    calls.push({ threshold: threshold, defined: callback !== undefined })
    original(threshold, callback)
  }
  app.render(<List dataSource={source} renderers={renderers} onEndReached={cbA} />)
  console.log('PROBE same-props calls', JSON.stringify(calls))
  expect(calls).toHaveLength(0)
  app.render(<List dataSource={source} renderers={renderers} onEndReached={cbB} />)
  console.log('PROBE new-callback calls', JSON.stringify(calls))
  expect(calls).toHaveLength(1)
  list.endReached?.callback(7)
  expect(first).toEqual([])
  expect(second).toEqual([7])
  app.render(<List dataSource={source} renderers={renderers} />)
  expect(list.endReached).toBeUndefined()
  expect(calls[calls.length - 1]).toEqual({ threshold: 0, defined: false })
  app.render(<List dataSource={source} renderers={renderers} onEndReached={cbA} />)
  expect(list.endReached?.threshold).toBe(0.5)
  console.log('PROBE final calls', JSON.stringify(calls))
  expect(calls).toHaveLength(3)
  app.unmount()
})

for (const bad of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
  test(`probe: threshold ${bad} is rejected`, () => {
    const app = mount()
    const source = createSource()
    let caught: unknown
    try {
      app.render(<List dataSource={source} renderers={renderers} onEndReached={() => {}} onEndReachedThreshold={bad} />)
    } catch (error) {
      caught = error
    }
    console.log('PROBE threshold', bad, String(caught))
    expect(caught).toBeInstanceOf(RangeError)
    expect(String(caught)).toContain('onEndReachedThreshold must be finite and non-negative')
  })
}
