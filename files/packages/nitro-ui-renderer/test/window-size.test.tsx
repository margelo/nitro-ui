import { expect, test } from 'bun:test'
import { Component, type ReactNode } from 'react'
import { FakeView } from './listHarness'
import type { Window } from '../src/specs/Window.nitro'
import type { Size } from '../src/specs/Size'
import type { RendererContextValue } from '../src/testing'

const { createNitroRenderer } = await import('../src/NitroRendererHostConfig')
const { RootProviders } = await import('../src/testing')
const { useWindowSize } = await import('../src/hooks/useWindowSize')
const { useBreakpoint } = await import('../src/hooks/useBreakpoint')

class FakeWindow {
  sizeReads = 0
  addCalls = 0
  listeners = new Set<(s: Size) => void>()
  constructor(public width: number, public height: number) {}
  get size(): Size {
    this.sizeReads += 1
    return { width: this.width, height: this.height }
  }
  addOnSizeChangedListener(listener: (s: Size) => void) {
    this.addCalls += 1
    this.listeners.add(listener)
    return { remove: () => { this.listeners.delete(listener) } }
  }
  resize(width: number, height: number) {
    this.width = width
    this.height = height
    for (const l of [...this.listeners]) l({ width: width, height: height })
  }
}

function mount(win: FakeWindow | undefined) {
  const root = new FakeView('root')
  const nitroRenderer = createNitroRenderer(root)
  const renderer: RendererContextValue = {
    flushSync: nitroRenderer.flushSync,
    createPortal: (children, container, key) => nitroRenderer.createPortal(children, container, key),
  }
  const reconciler = nitroRenderer.reconciler
  const uncaught: unknown[] = []
  const fiber = reconciler.createContainer({ rootView: root }, 1, null, false, false, 'test', (e: unknown) => { uncaught.push(e) }, () => {}, () => {}, () => {}, null)
  const flush = () => {
    reconciler.flushSyncWork()
    reconciler.flushPassiveEffects()
    reconciler.flushSyncWork()
    reconciler.flushPassiveEffects()
  }
  return {
    uncaught: uncaught,
    render(content: ReactNode) {
      const element = <RootProviders renderer={renderer} window={win as unknown as Window | undefined}>{content}</RootProviders>
      reconciler.updateContainerSync(element, fiber, null, null)
      flush()
    },
    act(fn: () => void) {
      nitroRenderer.flushSync(fn)
      flush()
    },
    unmount() {
      reconciler.updateContainerSync(null, fiber, null, null)
      flush()
    },
  }
}

const BP = { sm: 0, md: 600, lg: 1024 } as const
const nextTask = () => new Promise(resolve => setTimeout(resolve, 0))

class Boundary extends Component<{ onError: (e: unknown) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) { this.props.onError(error) }
  render() { return this.state.failed ? null : this.props.children }
}

test('useWindowSize reports size, updates on resize, keeps identity for equal dims', async () => {
  const win = new FakeWindow(390, 844)
  const app = mount(win)
  const seen: Readonly<Size>[] = []
  function Reader() { seen.push(useWindowSize()); return null }
  app.render(<Reader />)
  expect(seen.at(-1)).toEqual({ width: 390, height: 844 })
  app.act(() => win.resize(844, 390))
  expect(seen.at(-1)).toEqual({ width: 844, height: 390 })
  const before = seen.at(-1)
  await nextTask()
  app.render(<Reader />)
  expect(seen.at(-1)).toBe(before)
  app.unmount()
})

test('useBreakpoint re-renders only when crossing thresholds (inclusive min-width)', () => {
  const win = new FakeWindow(390, 844)
  const app = mount(win)
  const bps: string[] = []
  function Reader() { bps.push(useBreakpoint(BP)); return null }
  app.render(<Reader />)
  expect(bps).toEqual(['sm'])
  app.act(() => win.resize(500, 844))
  expect(bps).toEqual(['sm'])
  app.act(() => win.resize(500, 300))
  expect(bps).toEqual(['sm'])
  app.act(() => win.resize(600, 300))
  expect(bps).toEqual(['sm', 'md'])
  app.act(() => win.resize(1023.5, 300))
  expect(bps).toEqual(['sm', 'md'])
  app.act(() => win.resize(1024, 300))
  expect(bps).toEqual(['sm', 'md', 'lg'])
  app.act(() => win.resize(599.5, 300))
  expect(bps).toEqual(['sm', 'md', 'lg', 'sm'])
  app.unmount()
})

test('hooks share one native listener per window, remove it on unmount and resubscribe fresh', async () => {
  const win = new FakeWindow(390, 844)
  const app = mount(win)
  const sizes: number[] = []
  const bps: string[] = []
  function A() { sizes.push(useWindowSize().width); return null }
  function B() { bps.push(useBreakpoint(BP)); return null }
  app.render(<><A /><B /><A /></>)
  expect(win.addCalls).toBe(1)
  expect(win.listeners.size).toBe(1)
  app.act(() => win.resize(700, 844))
  expect(sizes.slice(-2)).toEqual([700, 700])
  expect(bps.at(-1)).toBe('md')
  app.unmount()
  expect(win.listeners.size).toBe(0)
  win.width = 1200
  await nextTask()
  const app2 = mount(win)
  app2.render(<><A /><B /></>)
  expect(sizes.at(-1)).toBe(1200)
  expect(bps.at(-1)).toBe('lg')
  expect(win.listeners.size).toBe(1)
  app2.act(() => win.resize(300, 844))
  expect(bps.at(-1)).toBe('sm')
  app2.unmount()
  expect(win.listeners.size).toBe(0)
})

test('a resize between render and subscribe is picked up', () => {
  const win = new FakeWindow(390, 844)
  const app = mount(win)
  const sizes: number[] = []
  const bps: string[] = []
  let mutated = false
  function A() { sizes.push(useWindowSize().width); bps.push(useBreakpoint(BP)); return null }
  function Mutator() { if (!mutated) { mutated = true; win.width = 800 } return null }
  app.render(<><A /><Mutator /></>)
  expect(sizes.at(-1)).toBe(800)
  expect(bps.at(-1)).toBe('md')
  app.unmount()
})

test('native size is read at most once per task across many readers', () => {
  const win = new FakeWindow(390, 844)
  const app = mount(win)
  function A() { useWindowSize(); useBreakpoint(BP); return null }
  app.render(<>{Array.from({ length: 20 }, (_, i) => <A key={i} />)}</>)
  const afterMount = win.sizeReads
  app.act(() => win.resize(700, 844))
  const perResize = win.sizeReads - afterMount
  console.log(`sizeReads mount=${afterMount} resize=${perResize}`)
  expect(afterMount).toBeLessThanOrEqual(2)
  expect(perResize).toBeLessThanOrEqual(2)
  app.unmount()
})

function expectBreakpointError(map: Record<string, number>, pattern: RegExp) {
  const win = new FakeWindow(390, 844)
  const app = mount(win)
  const errors: unknown[] = []
  function B() { useBreakpoint(map); return null }
  app.render(<Boundary onError={e => errors.push(e)}><B /></Boundary>)
  expect(errors.length).toBeGreaterThan(0)
  expect(String(errors[0])).toMatch(pattern)
  app.unmount()
}

test('invalid breakpoint maps throw descriptive errors', () => {
  expectBreakpointError({}, /at least one breakpoint/)
  expectBreakpointError({ md: 600, lg: 1024 }, /0-width base breakpoint/)
  expectBreakpointError({ sm: 0, md: -1 }, /non-negative finite/)
  expectBreakpointError({ sm: 0, md: Number.NaN }, /non-negative finite/)
  expectBreakpointError({ sm: 0, md: Number.POSITIVE_INFINITY }, /non-negative finite/)
})

test('useWindowSize without a window throws the missing-window error', () => {
  const app = mount(undefined)
  const errors: unknown[] = []
  function A() { useWindowSize(); return null }
  app.render(<Boundary onError={e => errors.push(e)}><A /></Boundary>)
  expect(String(errors[0])).toMatch(/NitroUI window root/)
  app.unmount()
})
