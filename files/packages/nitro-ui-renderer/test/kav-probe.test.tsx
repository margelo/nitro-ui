import { expect, mock, test } from 'bun:test'

type Frame = { x: number; y: number; width: number; height: number }
let nextNode = 1
const nodes = new Map<number, any>()
const insets = new Map<number, Record<string, number>>()
let containerFrame: Frame = { x: 0, y: 0, width: 320, height: 800 }
let currentRoot: any
let applyCount = 0

class FakeView {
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
  cornerCurve = 'circular'
  maskedCorners = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight']
  safeAreaInsets = { top: 0, right: 0, bottom: 0, left: 0 }
  translation = { x: 0, y: 0, z: 0 }
  scale = { x: 1, y: 1, z: 1 }
  rotation = 0
  isUserInteractionEnabled = true
  constructor(readonly kind: string) { nodes.set(this.layoutNodePtr, { view: this, children: [] }) }
  appendChild(child: any) { child.parent?.removeChild(child); child.parent = this; this.children.push(child) }
  insertBefore(child: any, before: any) { child.parent?.removeChild(child); const i = this.children.indexOf(before); child.parent = this; this.children.splice(i, 0, child) }
  removeChild(child: any) { this.children = this.children.filter(c => c !== child); child.parent = undefined }
  getFrame() { return this.frame }
  getFrameInWindow() { return this.frame }
  setFrame(v: Frame) { this.frame = v }
  setHidden() {}
  setBackgroundColor(v?: number) { this.backgroundColor = v }
  setBorderColor(v?: number) { this.borderColor = v }
  setTranslation(x: number, y: number, z: number) { this.translation = { x, y, z } }
  setScale(x: number, y: number, z: number) { this.scale = { x, y, z } }
  setRotation(d: number) { this.rotation = d }
  setGestureRecognizers() {}
  afterUpdate() {}
  animate(): never { throw new Error('no') }
  animateSpring(): never { throw new Error('no') }
  equals(o: any) { return o === this }
  dispose() {}
}
class FakeLabel extends FakeView { constructor() { super('text') } }

function nodeFor(p: number) { const n = nodes.get(p); if (!n) throw new Error('unknown node ' + p); return n }
function detach(p: number) { const c = nodeFor(p); if (c.owner === undefined) return; const par = nodeFor(c.owner); par.children = par.children.filter((x: number) => x !== p); c.owner = undefined }
const layoutImpl: Record<string, unknown> = {
  NLNullNode() { return 0 },
  NLNodeFromHandle(p: number) { return p },
  NLChildCount(p: number) { return nodeFor(p).children.length },
  NLFirstChild(p: number) { return nodeFor(p).children[0] ?? 0 },
  NLAppendChild(parent: number, child: number) { detach(child); nodeFor(child).owner = parent; nodeFor(parent).children.push(child) },
  NLInsertBefore(parent: number, child: number, before: number) { if (child === before) return; detach(child); const ch = nodeFor(parent).children; nodeFor(child).owner = parent; ch.splice(ch.indexOf(before), 0, child) },
  NLRemoveChild(parent: number, child: number) { if (nodeFor(child).owner === parent) detach(child) },
  NLSolve() {},
  NLApplyLayout(p: number) {
    applyCount += 1
    if (currentRoot && p === currentRoot.layoutNodePtr) currentRoot.children[0]?.setFrame({ ...containerFrame })
  },
  NLSetInset(node: number, edge: string, value: number) { const r = insets.get(node) ?? {}; r[edge] = value; insets.set(node, r) },
}
const layoutMock = new Proxy(layoutImpl, {
  get(target, prop): unknown {
    if (prop in target) return Reflect.get(target, prop)
    if (typeof prop === 'string' && prop.startsWith('NLSet')) return () => {}
    return prop
  },
})
Object.defineProperty(globalThis, 'nitroLayout', { value: layoutMock, configurable: true })
mock.module('../src/hybrids', () => ({ Application: { createView: () => new FakeView('view') }, Label: FakeLabel }))
mock.module('nitro-ui-core', () => ({ Platform: { OS: 'android' } }))
const { createNitroRenderer } = await import('../src/NitroRendererHostConfig')
const { RootProviders } = await import('../src/testing')
const { KeyboardAvoidingView } = await import('../src/components/KeyboardAvoidingView')

const settle = async () => { for (let i = 0; i < 5; i++) await Bun.sleep(2) }

async function mount() {
  const root = new FakeView('root')
  root.frame = { x: 0, y: 0, width: 320, height: 800 }
  root.safeAreaInsets = { top: 0, right: 0, bottom: 34, left: 0 }
  currentRoot = root
  let kb: ((h: number, t: number) => void) | undefined
  const controller: any = {
    view: root, keyboardHeight: 0, keyboardInset: 0,
    addOnKeyboardHeightChangedListener(l: any) { kb = l; return { remove() { kb = undefined } } },
    addOnKeyboardInsetChangedListener() { return { remove() {} } },
    addOnSafeAreaInsetsChangedListener() { return { remove() {} } },
    addOnSizeChangedListener() { return { remove() {} } },
  }
  const nr = createNitroRenderer(root as any)
  const active = { count: 0 }
  const renderer: any = {
    flushSync: nr.flushSync, createPortal: nr.createPortal, flushLayout: nr.flushLayout,
    addLayoutListener(l: () => void) { active.count += 1; const remove = nr.addLayoutListener(l); return () => { active.count -= 1; remove() } },
  }
  const fail = (e: unknown) => { throw e }
  const fiber = nr.reconciler.createContainer({ rootView: root } as any, 1, null, false, false, 'test', fail, fail, fail, () => {}, null)
  const render = (el: any) => {
    nr.reconciler.updateContainerSync(<RootProviders renderer={renderer} viewController={controller}>{el}</RootProviders>, fiber, null, null)
    nr.reconciler.flushSyncWork()
  }
  render(<KeyboardAvoidingView contentLayout={{ padding: 16 }} />)
  await settle()
  const container = root.children[0]!
  const content = container.children[0]!
  return {
    nr, active, container,
    bottom: () => insets.get(content.layoutNodePtr)?.NLBottom,
    async keyboard(h: number, t = h) { controller.keyboardHeight = t; kb?.(h, t); await settle() },
    async unmount() { nr.reconciler.updateContainerSync(null, fiber, null, null); nr.reconciler.flushSyncWork(); nr.reconciler.flushPassiveEffects(); await settle() },
  }
}

test('full-screen container: rests on safe area, then follows keyboard', async () => {
  containerFrame = { x: 0, y: 0, width: 320, height: 800 }
  const app = await mount()
  const seen = [app.bottom()]
  await app.keyboard(150, 300); seen.push(app.bottom())
  await app.keyboard(300); seen.push(app.bottom())
  await app.keyboard(20, 0); seen.push(app.bottom())
  await app.keyboard(0); seen.push(app.bottom())
  console.log('full-screen bottoms [kb 0,150,300,20,0]:', JSON.stringify(seen))
  expect(seen).toEqual([34, 150, 300, 34, 34])
  await app.unmount()
})

test('container ending 100 above root bottom subtracts the gap and clamps', async () => {
  containerFrame = { x: 0, y: 0, width: 320, height: 700 }
  const app = await mount()
  const seen = [app.bottom()]
  await app.keyboard(300); seen.push(app.bottom())
  await app.keyboard(2000); seen.push(app.bottom())
  console.log('gap-100 bottoms [kb 0,300,2000]:', JSON.stringify(seen))
  expect(seen).toEqual([0, 200, 700])
  await app.unmount()
})

test('a later layout pass that moves the container updates the overlap', async () => {
  containerFrame = { x: 0, y: 0, width: 320, height: 800 }
  const app = await mount()
  await app.keyboard(300)
  const before = app.bottom()
  containerFrame = { x: 0, y: 100, width: 320, height: 600 }
  app.nr.flushLayout()
  await settle()
  const after = app.bottom()
  console.log('moved container: before', before, 'after', after)
  expect(before).toBe(300)
  expect(after).toBe(200)
  await app.unmount()
})

test('a keyboard frame does one layout pass and no React commit', async () => {
  containerFrame = { x: 0, y: 0, width: 320, height: 800 }
  const app = await mount()
  const deltas: number[] = []
  for (const h of [50, 120, 250, 300]) {
    const start = applyCount
    await app.keyboard(h, 300)
    deltas.push(applyCount - start)
  }
  console.log('layout passes per keyboard frame:', JSON.stringify(deltas))
  expect(deltas).toEqual([1, 1, 1, 1])
  await app.unmount()
})

test('unmount removes the layout listener', async () => {
  containerFrame = { x: 0, y: 0, width: 320, height: 800 }
  const app = await mount()
  const mounted = app.active.count
  await app.unmount()
  console.log('active layout listeners mounted/unmounted:', mounted, app.active.count)
  expect(mounted).toBe(1)
  expect(app.active.count).toBe(0)
  expect(() => app.nr.flushLayout()).not.toThrow()
})
