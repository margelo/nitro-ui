import { afterAll, beforeEach, expect, mock, test } from 'bun:test'
import { createContext, memo, useContext, useState, type ReactNode } from 'react'
import type { HybridObject } from 'nitro-core'
import type { View as NativeView, CornerCurve } from '../src/specs/View.nitro'
import type { Corner } from '../src/specs/Corner'
import type { Frame } from '../src/specs/Frame'
import type { GestureRecognizer } from '../src/specs/Gestures/GestureRecognizer.nitro'
import type { ListItemDescriptor, ListView as NativeListView } from '../src/specs/ListView.nitro'
import type { ListItem } from '../src/components/List/ListDataSource'

interface YogaNode {
  children: number[]
  owner?: number
}
let nextNode = 1
const nodes = new Map<number, YogaNode>()
const created: FakeView[] = []

function nodeFor(pointer: number): YogaNode {
  const node = nodes.get(pointer)
  if (node === undefined) throw new Error(`Unknown test Yoga node: ${pointer}`)
  return node
}

function fakeView(view: NativeView | undefined): FakeView {
  if (view instanceof FakeView) return view
  throw new Error('Expected a test native view')
}

class FakeView implements NativeView {
  readonly yogaNodePtr = nextNode++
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
  isUserInteractionEnabled = true

  constructor(readonly kind: string) {
    nodes.set(this.yogaNodePtr, { children: [] })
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
  setFrame(value: Frame) { this.frame = value }
  setBackgroundColor(value?: number) { this.backgroundColor = value }
  setBorderColor(value?: number) { this.borderColor = value }
  setTranslation(x: number, y: number, z: number) { this.translation = { x: x, y: y, z: z } }
  setScale(x: number, y: number, z: number) { this.scale = { x: x, y: y, z: z } }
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

const yogaImpl = {
  YGNodeGetChildCount(pointer: number) { const node = nodeFor(pointer); return node.children.length },
  YGNodeGetChild(pointer: number, index: number) { const node = nodeFor(pointer); return node.children[index] },
  YGNodeGetOwner(pointer: number) { const node = nodeFor(pointer); return node.owner },
  YGNodeInsertChild(pointer: number, childPointer: number, index: number) {
    const node = nodeFor(pointer)
    const child = nodeFor(childPointer)
    if (child.owner !== undefined) throw new Error('Yoga child already has an owner')
    child.owner = pointer
    node.children.splice(index, 0, childPointer)
  },
  YGNodeRemoveChild(pointer: number, childPointer: number) {
    const node = nodeFor(pointer)
    const child = nodeFor(childPointer)
    node.children = node.children.filter(value => value !== childPointer)
    child.owner = undefined
  },
  YGNodeGetHasNewLayout() { return true },
  YGNodeSetHasNewLayout() {},
  YGNodeCalculateLayout() {},
  YGNodeLayoutGetWidth() { return 320 },
  YGNodeLayoutGetHeight() { return 60 },
  YGNodeLayoutGetLeft() { return 0 },
  YGNodeLayoutGetTop() { return 0 },
}
const yogaMock = new Proxy(yogaImpl, {
  get(target, property): unknown {
    if (property in target) { const value: unknown = Reflect.get(target, property); return value }
    if (typeof property === 'string' && property.startsWith('YGNodeStyleSet')) {
      return () => {}
    }
    return property
  },
})
const originalYoga = Object.getOwnPropertyDescriptor(globalThis, 'yoga')
Object.defineProperty(globalThis, 'yoga', { value: yogaMock, configurable: true })

afterAll(() => {
  if (originalYoga === undefined) {
    Reflect.deleteProperty(globalThis, 'yoga')
  } else {
    Object.defineProperty(globalThis, 'yoga', originalYoga)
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
  return {
    root: root,
    renderer: renderer,
    render(content: ReactNode) {
      const element = <RendererContext value={renderer}>{content}</RendererContext>
      reconciler.updateContainerSync(element, fiber, null, null)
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

beforeEach(() => { created.length = 0 })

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
