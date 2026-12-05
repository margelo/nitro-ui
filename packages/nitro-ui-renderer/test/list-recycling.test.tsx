import { afterAll, beforeEach, expect, mock, test } from 'bun:test'
import { createContext, memo, useContext, useState, type ReactNode } from 'react'
import type { HybridObject } from 'nitro-core'
import type { View as NativeView, CornerCurve } from '../src/specs/View.nitro'
import type { Corner } from '../src/specs/Corner'
import type { Frame } from '../src/specs/Frame'
import type { GestureRecognizer } from '../src/specs/Gestures/GestureRecognizer.nitro'
import type { ListItemDescriptor, ListView as NativeListView } from '../src/specs/ListView.nitro'
import type { ListItem } from '../src/components/List/ListDataSource'

interface LayoutNode {
  view: FakeView
  children: number[]
  owner?: number
}
let nextNode = 1
const nodes = new Map<number, LayoutNode>()
const created: FakeView[] = []
const layoutRuns: number[] = []

function nodeFor(pointer: number): LayoutNode {
  const node = nodes.get(pointer)
  if (node === undefined) throw new Error(`Unknown test layout node: ${pointer}`)
  return node
}

function fakeView(view: NativeView | undefined): FakeView {
  if (view instanceof FakeView) return view
  throw new Error('Expected a test native view')
}

class FakeView implements NativeView {
  clipsToBounds = false
  readonly layoutNodePtr = nextNode++
  frame: Frame = { x: 0, y: 0, width: 320, height: 60 }
  parent?: FakeView
  children: FakeView[] = []
  text?: string
  backgroundColor?: number
  borderWidth?: number
  borderColor?: number
  opacity = 1
  cornerRadius = 0
  cornerCurve: CornerCurve = 'circular'
  maskedCorners: Corner[] = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight']
  safeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 }
  translation = { x: 0, y: 0, z: 0 }
  scale = { x: 1, y: 1, z: 1 }
  rotation = 0
  isUserInteractionEnabled = true

  constructor(readonly kind: string) {
    nodes.set(this.layoutNodePtr, { view: this, children: [] })
    created.push(this)
  }
  appendChild(value: NativeView) {
    const child = fakeView(value)
    child.parent?.removeChild(child)
    child.parent = this
    this.children.push(child)
  }
  insertBefore(value: NativeView, beforeValue: NativeView) {
    const child = fakeView(value)
    const before = fakeView(beforeValue)
    child.parent?.removeChild(child)
    const index = this.children.indexOf(before)
    child.parent = this
    this.children.splice(index, 0, child)
  }
  removeChild(value: NativeView) {
    const child = fakeView(value)
    this.children = this.children.filter(candidate => candidate !== child)
    child.parent = undefined
  }
  getFrame() { return this.frame }
  getFrameInWindow() { return this.frame }
  setFrame(value: Frame) { this.frame = value }
  setHidden(_hidden: boolean) {}
  setBackgroundColor(value?: number) { this.backgroundColor = value }
  setBorderColor(value?: number) { this.borderColor = value }
  setTranslation(x: number, y: number, z: number) { this.translation = { x: x, y: y, z: z } }
  setScale(x: number, y: number, z: number) { this.scale = { x: x, y: y, z: z } }
  setRotation(degrees: number) { this.rotation = degrees }
  setGestureRecognizers(_recognizers?: GestureRecognizer[]) {}
  afterUpdate() {}
  animate(): never { throw new Error('Animations are outside this renderer test') }
  animateSpring(): never { throw new Error('Animations are outside this renderer test') }
  equals(other: HybridObject) { return other === this }
  dispose() {}
}

class FakeLabel extends FakeView {
  constructor() { super('text') }
}

class FakeListView extends FakeView implements Pick<NativeListView, 'applySnapshot' | 'clearDataSource' | 'clearRefreshControl' | 'setRefreshControl'> {
  showsVerticalScrollIndicator = true
  showsHorizontalScrollIndicator = true
  descriptors: ListItemDescriptor[] = []
  renderCell?: Parameters<NativeListView['applySnapshot']>[2]
  cells = new Map<number, { content: FakeView; itemId: string }>()

  constructor() { super('list') }
  setHorizontal(_horizontal: boolean) {}
  setEstimatedItemSize(_size?: number) {}
  applySnapshot(items: ListItemDescriptor[], _animated: boolean, render: Parameters<NativeListView['applySnapshot']>[2], onApplied: () => void) {
    const previous = new Map<string, number>()
    for (const item of this.descriptors) previous.set(item.id, item.version)
    this.descriptors = items
    this.renderCell = render
    for (const [index, item] of items.entries()) {
      if (previous.get(item.id) === item.version) continue
      for (const [cellId, cell] of this.cells) {
        if (cell.itemId === item.id) render(cellId, cell.content, item.id, index)
      }
    }
    onApplied()
  }
  requestCell(cellId: number, index: number, content: FakeView) {
    const item = this.descriptors[index]
    const render = this.renderCell
    if (item === undefined || render === undefined) throw new Error('Missing list snapshot')
    this.cells.set(cellId, { content: content, itemId: item.id })
    render(cellId, content, item.id, index)
  }
  refreshCallback: (() => void) | undefined
  setRefreshControl(onRefresh: () => void) { this.refreshCallback = onRefresh }
  clearRefreshControl() { this.refreshCallback = undefined }
  clearDataSource() {
    this.renderCell = undefined
    this.cells.clear()
  }
}

function detachNode(pointer: number) {
  const child = nodeFor(pointer)
  if (child.owner === undefined) return
  const parent = nodeFor(child.owner)
  parent.children = parent.children.filter(value => value !== pointer)
  child.owner = undefined
}
function applyTestFrames(pointer: number) {
  const node = nodeFor(pointer)
  node.view.setFrame({ x: 0, y: 0, width: 320, height: 60 })
  for (const child of node.children) applyTestFrames(child)
}

const layoutImpl = {
  NLNullNode() { return 0 },
  NLNodeFromHandle(pointer: number) { return pointer },
  NLChildCount(pointer: number) { return nodeFor(pointer).children.length },
  NLFirstChild(pointer: number) { return nodeFor(pointer).children[0] ?? 0 },
  NLAppendChild(parent: number, child: number) {
    detachNode(child)
    nodeFor(child).owner = parent
    nodeFor(parent).children.push(child)
  },
  NLInsertBefore(parent: number, child: number, before: number) {
    if (child === before) return
    detachNode(child)
    const children = nodeFor(parent).children
    const index = children.indexOf(before)
    if (index < 0) throw new Error('Missing reference child')
    nodeFor(child).owner = parent
    children.splice(index, 0, child)
  },
  NLRemoveChild(parent: number, child: number) {
    if (nodeFor(child).owner === parent) detachNode(child)
  },
  NLSolve() {},
  NLApplyLayout(pointer: number) {
    layoutRuns.push(pointer)
    applyTestFrames(pointer)
  },
}
const layoutMock = new Proxy(layoutImpl, {
  get(target, property): unknown {
    if (property in target) { const value: unknown = Reflect.get(target, property); return value }
    if (typeof property === 'string' && property.startsWith('NLSet')) return () => {}
    return property
  },
})
const originalLayout = Object.getOwnPropertyDescriptor(globalThis, 'nitroLayout')
Object.defineProperty(globalThis, 'nitroLayout', { value: layoutMock, configurable: true })

afterAll(() => {
  if (originalLayout === undefined) {
    Reflect.deleteProperty(globalThis, 'nitroLayout')
  } else {
    Object.defineProperty(globalThis, 'nitroLayout', originalLayout)
  }
})
mock.module('../src/hybrids', () => ({
  Application: { createView: () => new FakeView('view') },
  Label: FakeLabel,
}))
mock.module('../src/specs/ListView.nitro', () => ({ ListView: FakeListView }))
const { createNitroRenderer } = await import('../src/NitroRendererHostConfig')
const { RendererContext } = await import('../src/contexts/RendererContext')
const { Text } = await import('../src/components/Text')
const { List } = await import('../src/components/List/List')
const { createListDataSource } = await import('../src/components/List/ListDataSource')

function mount() {
  const root = new FakeView('root')
  const renderer = createNitroRenderer(root)
  const reconciler = renderer.reconciler
  const fail = (error: unknown) => { throw error }
  const fiber = reconciler.createContainer({ rootView: root }, 1, null, false, false, 'test', fail, fail, fail, () => {}, null)
  function schedule(content: ReactNode) {
    const element = <RendererContext value={renderer}>{content}</RendererContext>
    reconciler.updateContainerSync(element, fiber, null, null)
  }
  return {
    root: root,
    renderer: renderer,
    schedule: schedule,
    render(content: ReactNode) {
      schedule(content)
      reconciler.flushSyncWork()
    },
    unmount() {
      reconciler.updateContainerSync(null, fiber, null, null)
      reconciler.flushSyncWork()
      reconciler.flushPassiveEffects()
    },
  }
}
function texts(view: FakeView): string[] {
  const result: string[] = []
  if (view.text != null) result.push(view.text)
  for (const child of view.children) {
    const childTexts = texts(child)
    result.push(...childTexts)
  }
  return result
}
function listView(): FakeListView {
  const view = created.find(view => view instanceof FakeListView)
  if (view instanceof FakeListView) return view
  throw new Error('Expected a native list')
}

beforeEach(() => {
  created.length = 0
  layoutRuns.length = 0
})

test('requested cells render synchronously in the app context', () => {
  const app = mount()
  const Context = createContext('missing')
  type Types = { row: { id: string } }
  const source = createListDataSource<Types>()
  const data: ListItem<Types>[] = Array.from({ length: 500 }, (_, index) => ({ key: `item-${index}`, type: 'row', data: { id: `item-${index}` }, height: 60 }))
  source.replaceData(data)
  const rendered: string[] = []
  const Row = memo(function Row({ item }: { item: ListItem<Types> }) {
    rendered.push(item.key)
    const theme = useContext(Context)
    const [initialID] = useState(item.key)
    return <Text>{`${theme}:${item.key}:${initialID}`}</Text>
  })
  const renderers = { row: ({ item }: { item: ListItem<Types> }) => <Row key={item.key} item={item} /> }
  function content(theme: string) { return <Context value={theme}><List dataSource={source} renderers={renderers} /></Context> }
  const initial = content('dark')
  app.render(initial)
  const list = listView()
  const initialLabels = created.filter(view => view.kind === 'text')
  expect(initialLabels).toHaveLength(0)
  const cells = Array.from({ length: 8 }, () => new FakeView('cell'))
  for (const [index, cell] of cells.entries()) {
    rendered.length = 0
    list.requestCell(index, index, cell)
    expect(rendered).toEqual([`item-${index}`])
    const output = texts(cell)
    expect(output).toEqual([`dark:item-${index}:item-${index}`])
  }
  for (const [index, cell] of cells.entries()) {
    rendered.length = 0
    list.requestCell(index, index + 400, cell)
    expect(rendered).toEqual([`item-${index + 400}`])
    const output = texts(cell)
    expect(output).toEqual([`dark:item-${index + 400}:item-${index + 400}`])
  }
  expect(list.cells.size).toBe(8)
  const first = fakeView(cells[0])
  rendered.length = 0
  const previousCreated = created.length
  list.requestCell(0, 400, first)
  expect(rendered).toEqual([])
  expect(created.length).toBe(previousCreated)
  const updated = content('light')
  app.render(updated)
  expect(rendered).toHaveLength(8)
  const updatedText = texts(first)
  expect(updatedText).toEqual(['light:item-400:item-400'])
  app.unmount()
  expect(list.renderCell).toBeUndefined()
  expect(list.cells.size).toBe(0)
  const snapshotBeforeUpdate = list.descriptors
  source.replaceData([])
  expect(list.descriptors).toBe(snapshotBeforeUpdate)
})

test('same-key updates retain row state and keyed reuse resets it', () => {
  const app = mount()
  type Types = { row: { title: string } }
  const source = createListDataSource<Types>()
  source.replaceData([
    { key: 'a', type: 'row', data: { title: 'A' }, height: 60 },
    { key: 'b', type: 'row', data: { title: 'B' }, height: 60 },
    { key: 'c', type: 'row', data: { title: 'C' }, height: 60 },
  ])
  const updates = new Map<string, (value: number) => void>()
  const rendered: string[] = []
  const Row = memo(function Row({ item }: { item: ListItem<Types> }) {
    const [count, setCount] = useState(0)
    updates.set(item.key, setCount)
    rendered.push(item.key)
    return <Text>{`${item.data.title}:${count}`}</Text>
  })
  const renderers = { row: ({ item }: { item: ListItem<Types> }) => <Row key={item.key} item={item} /> }
  app.render(<List dataSource={source} renderers={renderers} />)
  const list = listView()
  const first = new FakeView('cell')
  const second = new FakeView('cell')
  list.requestCell(0, 0, first)
  list.requestCell(1, 1, second)
  rendered.length = 0
  const updateFirst = updates.get('a')
  if (updateFirst === undefined) throw new Error('Row was not mounted')
  app.renderer.flushSync(() => updateFirst(7))
  expect(rendered).toEqual(['a'])
  const statefulText = texts(first)
  expect(statefulText).toEqual(['A:7'])
  rendered.length = 0
  source.updateItem(0, { key: 'a', type: 'row', data: { title: 'Updated A' }, height: 60 })
  expect(rendered).toEqual(['a'])
  const updatedText = texts(first)
  expect(updatedText).toEqual(['Updated A:7'])
  rendered.length = 0
  list.requestCell(0, 2, first)
  expect(rendered).toEqual(['c'])
  const reusedText = texts(first)
  expect(reusedText).toEqual(['C:0'])
  app.renderer.flushSync(() => source.replaceData([]))
  const emptyFirst = texts(first)
  const emptySecond = texts(second)
  expect(emptyFirst).toEqual([])
  expect(emptySecond).toEqual([])
  app.unmount()
})

test('a recycled cell lays out its portal and other roots changed by the same flush', () => {
  const app = mount()
  type Rows = { row: { title: string } }
  const source = createListDataSource<Rows>()
  source.replaceData([
    { key: 'a', type: 'row', data: { title: 'A' } },
    { key: 'b', type: 'row', data: { title: 'B' } },
    { key: 'c', type: 'row', data: { title: 'C' } },
    { key: 'd', type: 'row', data: { title: 'D' } },
  ])
  const screenName = createContext('')
  function ToggleRow(props: { title: string }) {
    const name = useContext(screenName)
    if (name === 'next') return null
    return <Text>{props.title}</Text>
  }
  function Row(props: { item: ListItem<Rows> }) {
    if (props.item.key === 'b') return <ToggleRow title={props.item.data.title} />
    return <Text>{props.item.data.title}</Text>
  }
  const renderers = { row: ({ item }: { item: ListItem<Rows> }) => <Row item={item} /> }
  function content(name: string) {
    return (
      <screenName.Provider value={name}>
        <Text>{name}</Text>
        <List dataSource={source} renderers={renderers} />
      </screenName.Provider>
    )
  }
  const first = new FakeView('cell')
  const second = new FakeView('cell')
  const unchanged = new FakeView('cell')
  app.render(content('first'))
  const list = listView()
  list.requestCell(0, 0, first)
  list.requestCell(1, 1, second)
  list.requestCell(2, 2, unchanged)

  layoutRuns.length = 0
  list.requestCell(0, 3, first)
  expect(layoutRuns).toEqual([first.layoutNodePtr])
  expect(texts(first)).toEqual(['D'])

  layoutRuns.length = 0
  list.requestCell(0, 3, first)
  expect(layoutRuns).toEqual([first.layoutNodePtr])

  layoutRuns.length = 0
  app.schedule(content('next'))
  list.requestCell(0, 0, first)
  expect(layoutRuns).toEqual([app.root.layoutNodePtr, first.layoutNodePtr, second.layoutNodePtr])
  expect(texts(app.root)).toEqual(['next'])
  expect(texts(first)).toEqual(['A'])
  expect(texts(second)).toEqual([])
  expect(texts(unchanged)).toEqual(['C'])

  layoutRuns.length = 0
  app.renderer.requestLayout()
  list.requestCell(0, 3, first)
  expect(layoutRuns).toEqual([app.root.layoutNodePtr, first.layoutNodePtr, unchanged.layoutNodePtr])
  app.unmount()
})
