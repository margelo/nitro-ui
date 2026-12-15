import { expect, test } from 'bun:test'
import type { ListItem } from '../src/components/List/ListDataSource'
import { FakeView, List, ListDataSource, Text, created, listView, mount, texts } from './listHarness'
const { View } = await import('../src/components/View')
const { viewRegistry } = await import('../src/ViewRegistry')

const calls: string[] = []
type Setter = (view: unknown, value: unknown, previous?: unknown) => void
function wrap(type: string, prop: string) {
  const all = viewRegistry.propSetters as unknown as Record<string, Record<string, Setter | undefined>>
  const setters = all[type]
  if (setters === undefined) throw new Error(`no setters for ${type}`)
  const original = setters[prop]
  if (original === undefined) throw new Error(`no setter ${type}.${prop}`)
  setters[prop] = (view, value, previous) => {
    calls.push(`${type}.${prop}=${String(value)}`)
    original(view, value, previous)
  }
}
for (const type of ['View', 'Text']) {
  wrap(type, 'accessible')
  wrap(type, 'aria-label')
}

function byKind(kind: string): FakeView[] {
  return created.filter(view => view.kind === kind)
}

test('views without accessibility props make no accessibility setter calls', () => {
  const app = mount()
  calls.length = 0
  app.render(<View><Text>plain</Text></View>)
  app.render(<View><Text>plain again</Text></View>)
  console.log('plain calls', JSON.stringify(calls))
  expect(calls).toEqual([])
  app.unmount()
})

test('setting and removing accessible and aria-label on a View', () => {
  const app = mount()
  calls.length = 0
  app.render(<View accessible aria-label="Group"><Text>x</Text></View>)
  const view = byKind('view')[0]
  if (view === undefined) throw new Error('no view')
  expect(view.accessible).toBe(true)
  expect(view.ariaLabel).toBe('Group')
  app.render(<View><Text>x</Text></View>)
  expect(byKind('view')).toHaveLength(1)
  console.log('set/remove calls', JSON.stringify(calls))
  expect(view.accessible).toBe(false)
  expect(view.ariaLabel).toBeUndefined()
  app.unmount()
})

test('removing accessible={false} from Text restores the accessible default', () => {
  const app = mount()
  calls.length = 0
  app.render(<Text accessible={false}>decor</Text>)
  const label = byKind('text')[0]
  if (label === undefined) throw new Error('no text')
  expect(label.accessible).toBe(false)
  app.render(<Text>decor</Text>)
  console.log('text calls', JSON.stringify(calls))
  expect(label.accessible).toBe(true)
  app.unmount()
})

test('rebinding a recycled row only calls changed accessibility setters', () => {
  const app = mount()
  type Types = { row: { title: string } }
  const source = new ListDataSource<Types>()
  const data: ListItem<Types>[] = ['A', 'B', 'C'].map(title => ({ key: title, type: 'row', data: { title: title }, height: 60 }))
  source.replaceData(data)
  function Row({ item }: { item: ListItem<Types> }) {
    return (
      <View accessible>
        <Text aria-label="constant">{item.data.title}</Text>
        <Text aria-label={`Label ${item.data.title}`}>{`sub ${item.data.title}`}</Text>
      </View>
    )
  }
  const renderers = { row: ({ item }: { item: ListItem<Types> }) => <Row item={item} /> }
  app.render(<List dataSource={source} renderers={renderers} />)
  const list = listView()
  const cell = new FakeView('cell')
  calls.length = 0
  list.requestCell(0, 0, cell)
  console.log('first bind calls', JSON.stringify(calls))
  expect(calls).toContain('View.accessible=true')
  const viewsBefore = byKind('view').length
  calls.length = 0
  list.requestCell(0, 2, cell)
  console.log('rebind calls', JSON.stringify(calls), 'texts', JSON.stringify(texts(cell)))
  expect(texts(cell)).toEqual(['C', 'sub C'])
  expect(byKind('view').length).toBe(viewsBefore)
  expect(calls).toEqual(['Text.aria-label=Label C'])
  const rowView = cell.children[0]
  expect(rowView?.accessible).toBe(true)
  expect(rowView?.children[1]?.ariaLabel).toBe('Label C')
  app.unmount()
})
