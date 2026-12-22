import { expect, test } from 'bun:test'
import { FakeScrollView, created, mount } from './listHarness'

const { ScrollView } = await import('../src/components/ScrollView')

function scrollView(): FakeScrollView {
  const view = created.find(view => view instanceof FakeScrollView)
  if (view instanceof FakeScrollView) return view
  throw new Error('Expected a native scroll view')
}

test('configures the native refresh control from the refreshControl prop', () => {
  const app = mount()
  let pulls = 0
  const onRefresh = () => { pulls += 1 }
  app.render(<ScrollView refreshControl={{ onRefresh: onRefresh, refreshing: false, tintColor: '#f00', progressViewOffset: 12 }} />)
  const view = scrollView()
  expect(view.refreshCalls).toEqual(['set false 12 4278190335'])
  app.renderer.flushSync(() => view.refreshCallback?.())
  expect(pulls).toBe(1)
  app.unmount()
})

test('updates the native control only when the refresh state changes', () => {
  const app = mount()
  const onRefresh = () => {}
  app.render(<ScrollView refreshControl={{ onRefresh: onRefresh, refreshing: false }} />)
  const view = scrollView()
  app.render(<ScrollView refreshControl={{ onRefresh: onRefresh, refreshing: false }} />)
  expect(view.refreshCalls).toEqual(['set false 0 undefined'])
  app.render(<ScrollView refreshControl={{ onRefresh: onRefresh, refreshing: true }} />)
  expect(view.refreshCalls).toEqual(['set false 0 undefined', 'set true 0 undefined'])
  app.unmount()
})

test('removes the native control when the prop is removed', () => {
  const app = mount()
  app.render(<ScrollView refreshControl={{ onRefresh: () => {}, refreshing: false }} />)
  const view = scrollView()
  app.render(<ScrollView />)
  expect(view.refreshCalls).toEqual(['set false 0 undefined', 'clear'])
  expect(view.refreshCallback).toBeUndefined()
  app.unmount()
})
