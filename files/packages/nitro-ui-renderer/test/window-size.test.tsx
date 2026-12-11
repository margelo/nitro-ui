import { afterAll, expect, test } from 'bun:test'
import { Component, useState, type ReactNode } from 'react'
import { mount, texts, Text } from './listHarness'
import { WindowContext } from '../src/contexts/WindowContext'
import { useWindowSize } from '../src/hooks/useWindowSize'
import { useBreakpoint } from '../src/hooks/useBreakpoint'
import type { Window } from '../src/specs/Window.nitro'
import type { Size } from '../src/specs/Size'

const errors: string[] = []
const originalError = console.error
console.error = (...args: unknown[]) => { errors.push(args.map(String).join(' ')); originalError(...args) }
afterAll(() => { console.error = originalError })

class FakeWindow {
  current: Size
  reads = 0
  addCalls = 0
  removeCalls = 0
  listeners = new Set<(size: Size) => void>()
  constructor(width: number, height: number) { this.current = { width: width, height: height } }
  get size(): Size { this.reads += 1; return { ...this.current } }
  addOnSizeChangedListener(listener: (size: Size) => void) {
    this.addCalls += 1
    this.listeners.add(listener)
    return { remove: () => { this.removeCalls += 1; this.listeners.delete(listener) } }
  }
  resize(width: number, height: number) {
    this.current = { width: width, height: height }
    for (const listener of [...this.listeners]) listener({ ...this.current })
  }
}
const asWindow = (w: FakeWindow) => w as unknown as Window
const settle = () => new Promise<void>(resolve => setTimeout(resolve, 10))
const BP = { sm: 0, md: 600, lg: 1024 } as const

test('useWindowSize reports size, updates on resize, keeps identity for same size', async () => {
  const win = new FakeWindow(390, 844)
  const app = mount()
  const seen: Readonly<Size>[] = []
  function Probe() {
    const size = useWindowSize()
    seen.push(size)
    return <Text>{`${size.width}x${size.height}`}</Text>
  }
  const tree = () => <WindowContext value={asWindow(win)}><Probe /></WindowContext>
  app.render(tree())
  await settle()
  expect(texts(app.root)).toEqual(['390x844'])
  expect(win.listeners.size).toBe(1)

  app.renderer.flushSync(() => win.resize(844, 390))
  await settle()
  expect(texts(app.root)).toEqual(['844x390'])

  const rendersBefore = seen.length
  app.renderer.flushSync(() => win.resize(844, 390))
  await settle()
  expect(seen.length).toBe(rendersBefore)

  // A parent re-render in a later task must return the same snapshot object.
  app.render(tree())
  await settle()
  expect(seen.length).toBe(rendersBefore + 1)
  expect(seen[seen.length - 1]).toBe(seen[seen.length - 2])

  app.unmount()
  expect(win.listeners.size).toBe(0)
  expect(win.removeCalls).toBe(1)
})

test('useBreakpoint re-renders only when crossing thresholds', async () => {
  const win = new FakeWindow(390, 844)
  const app = mount()
  const log: string[] = []
  function Probe() {
    const bp = useBreakpoint(BP)
    log.push(bp)
    return <Text>{bp}</Text>
  }
  app.render(<WindowContext value={asWindow(win)}><Probe /></WindowContext>)
  await settle()
  const step = async (w: number) => { app.renderer.flushSync(() => win.resize(w, 800)); await settle() }
  await step(500)
  await step(599.5)
  await step(600)
  await step(1023.5)
  await step(1024)
  await step(2000)
  await step(0)
  console.log('breakpoint render log:', JSON.stringify(log))
  expect(log).toEqual(['sm', 'md', 'lg', 'sm'])
  expect(texts(app.root)).toEqual(['sm'])
  app.unmount()
  expect(win.listeners.size).toBe(0)
})

test('hooks on one window share a single native listener; separate windows are isolated', async () => {
  const a = new FakeWindow(390, 844)
  const b = new FakeWindow(1200, 800)
  const app = mount()
  let setShowSecond: (v: boolean) => void = () => {}
  function Size1() { const s = useWindowSize(); return <Text>{`A:${s.width}`}</Text> }
  function Bp() { const bp = useBreakpoint(BP); return <Text>{`A:${bp}`}</Text> }
  function OtherBp() { const bp = useBreakpoint(BP); return <Text>{`B:${bp}`}</Text> }
  function Root() {
    const [showSecond, set] = useState(true)
    setShowSecond = set
    return (
      <WindowContext value={asWindow(a)}>
        <Size1 />
        {showSecond ? <Bp /> : null}
        <WindowContext value={asWindow(b)}><OtherBp /></WindowContext>
      </WindowContext>
    )
  }
  app.render(<Root />)
  await settle()
  expect(texts(app.root)).toEqual(['A:390', 'A:sm', 'B:lg'])
  expect(a.addCalls).toBe(1)
  expect(b.addCalls).toBe(1)
  app.renderer.flushSync(() => a.resize(700, 400))
  await settle()
  expect(texts(app.root)).toEqual(['A:700', 'A:md', 'B:lg'])
  app.renderer.flushSync(() => setShowSecond(false))
  await settle()
  expect(a.listeners.size).toBe(1)
  expect(a.removeCalls).toBe(0)
  app.unmount()
  expect(a.listeners.size).toBe(0)
  expect(b.listeners.size).toBe(0)
})

test('a resize between render and subscribe (no event) is picked up', async () => {
  const win = new FakeWindow(390, 844)
  const app = mount()
  let first = true
  function Probe() {
    const s = useWindowSize()
    if (first) {
      first = false
      // Native size changes before React subscribes; no event will be delivered for it.
      win.current = { width: 800, height: 600 }
    }
    return <Text>{`${s.width}x${s.height}`}</Text>
  }
  app.render(<WindowContext value={asWindow(win)}><Probe /></WindowContext>)
  await settle()
  expect(texts(app.root)).toEqual(['800x600'])
  app.unmount()
})

test('no React getSnapshot caching warnings were logged', () => {
  const bad = errors.filter(e => /getSnapshot|infinite loop|Maximum update depth/.test(e))
  expect(bad).toEqual([])
})

class Boundary extends Component<{ children: ReactNode; onError: (e: unknown) => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) { this.props.onError(error) }
  render() { return this.state.failed ? null : this.props.children }
}

test('__DEV__ rejects a breakpoint map without a 0 base', () => {
  const win = new FakeWindow(390, 844)
  const app = mount()
  const MISSING_BASE = { md: 600, lg: 1024 } as const
  function Probe() { const bp = useBreakpoint(MISSING_BASE); return <Text>{bp}</Text> }
  let caught: unknown
  let thrown: unknown
  try {
    app.render(<WindowContext value={asWindow(win)}><Boundary onError={e => { caught = e }}><Probe /></Boundary></WindowContext>)
  } catch (e) { thrown = e }
  const err = caught ?? thrown
  expect(String(err)).toContain('0-width base breakpoint')
})
