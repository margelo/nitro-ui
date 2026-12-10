import { expect, test } from 'bun:test'
import { FakeScrollView, List, created, createListDataSource, listView, mount } from './listHarness'

const { ScrollView } = await import('../src/components/ScrollView')

function scrollView(): FakeScrollView {
  const view = created.find(view => view instanceof FakeScrollView)
  if (view instanceof FakeScrollView) return view
  throw new Error('Expected a native scroll view')
}

test('ScrollView forwards keyboardDismissMode and restores none when it is removed', () => {
  const app = mount()
  app.render(<ScrollView keyboardDismissMode="on-drag" />)
  const view = scrollView()
  expect(view.keyboardDismissMode).toBe('on-drag')
  app.render(<ScrollView keyboardDismissMode="interactive" />)
  expect(view.keyboardDismissMode).toBe('interactive')
  app.render(<ScrollView />)
  expect(view.keyboardDismissMode).toBe('none')
  app.unmount()
})

test('ScrollView leaves keyboardDismissMode at none by default', () => {
  const app = mount()
  app.render(<ScrollView />)
  expect(scrollView().keyboardDismissMode).toBe('none')
  app.unmount()
})

test('List forwards keyboardDismissMode and restores none when it is removed', () => {
  const app = mount()
  const source = createListDataSource<{ row: { title: string } }>({})
  const renderers = { row: () => null }
  app.render(<List dataSource={source} renderers={renderers} keyboardDismissMode="on-drag" />)
  const list = listView()
  expect(list.keyboardDismissMode).toBe('on-drag')
  app.render(<List dataSource={source} renderers={renderers} />)
  expect(list.keyboardDismissMode).toBe('none')
  app.unmount()
})
