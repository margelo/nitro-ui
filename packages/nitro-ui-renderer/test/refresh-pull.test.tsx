import { expect, test } from 'bun:test'
import { useState } from 'react'
import type { RefreshControl } from '../src/components/RefreshControl'
import { FakeScrollView, List, ListDataSource, created, listView, mount } from './listHarness'

// A pull starts the native indicator before onRefresh runs, so native must hear
// `refreshing` again even when the committed value is the same as before the pull.

const { ScrollView } = await import('../src/components/ScrollView')

function scrollView(): FakeScrollView {
  const view = created.find(view => view instanceof FakeScrollView)
  if (view instanceof FakeScrollView) return view
  throw new Error('Expected a native scroll view')
}

const source = new ListDataSource<{ row: { title: string } }>()
const renderers = { row: () => null }

const hosts = [
  {
    name: 'ScrollView',
    element: (refreshControl: RefreshControl) => <ScrollView refreshControl={refreshControl} />,
    refreshingValues: () => scrollView().refreshCalls.map(call => call.startsWith('set true')),
    pull: () => scrollView().refreshCallback?.(),
  },
  {
    name: 'List',
    element: (refreshControl: RefreshControl) => <List dataSource={source} renderers={renderers} refreshControl={refreshControl} />,
    refreshingValues: () => listView().refreshingValues,
    pull: () => listView().refreshCallback?.(),
  },
]

for (const host of hosts) {
  test(`${host.name} applies refreshing again when onRefresh returns early`, () => {
    const app = mount()
    let pulls = 0
    const onRefresh = () => { pulls += 1 }
    app.render(host.element({ onRefresh: onRefresh, refreshing: false }))
    app.renderer.flushSync(host.pull)
    expect(host.refreshingValues()).toEqual([false, false])
    app.renderer.flushSync(host.pull)
    expect(host.refreshingValues()).toEqual([false, false, false])
    expect(pulls).toBe(2)
    app.unmount()
  })

  test(`${host.name} applies refreshing again when it goes true and back to false in one commit`, () => {
    const app = mount()
    function Screen() {
      const [refreshing, setRefreshing] = useState(false)
      const onRefresh = () => {
        setRefreshing(true)
        setRefreshing(false)
      }
      return host.element({ onRefresh: onRefresh, refreshing: refreshing })
    }
    app.render(<Screen />)
    app.renderer.flushSync(host.pull)
    expect(host.refreshingValues()).toEqual([false, false])
    app.unmount()
  })
}
