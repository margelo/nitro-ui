import { expect, test } from 'bun:test'
import { useLayoutEffect, type ReactNode } from 'react'
import { FakeView } from './listHarness'
import type { Size } from '../src/specs/Size'
import type { Window } from '../src/specs/Window.nitro'
import type { RendererContextValue } from '../src/testing'

const { createNitroRenderer } = await import('../src/NitroRendererHostConfig')
const { RootProviders } = await import('../src/testing')
const { useWindowSize } = await import('../src/hooks/useWindowSize')
const { useBreakpoint } = await import('../src/hooks/useBreakpoint')

class FakeWindow {
  sizeReads = 0
  addCalls = 0
  removeCalls = 0
  listeners = new Set<(size: Size) => void>()
  constructor(public width: number, public height: number) {}
  get size(): Size {
    this.sizeReads += 1
    return { width: this.width, height: this.height }
  }
  addOnSizeChangedListener(listener: (size: Size) => void) {
    this.addCalls += 1
    this.listeners.add(listener)
    return { remove: () => { this.removeCalls += 1; this.listeners.delete(listener) } }
  }
  resize(width: number, height: number) {
    this.width = width
    this.height = height
    for (const listener of [...this.listeners]) listener({ width: width, height: height })
  }
  asWindow(): Window { return this as unknown as Window }
}

function mount(window: Window | undefined) {
  const root = new FakeView('root')
  const nitroRenderer = createNitroRenderer(root)
  const renderer: RendererContextValue = {
    flushSync: nitroRenderer.flushSync,
    createPortal: (children, container, key) => nitroRenderer.createPortal(children, container, key),
  }
  const reconciler = nitroRenderer.reconciler
  const errors: unknown[] = []
  const record = (error: unknown) => { errors.push(error) }
  const fiber = reconciler.createContainer({ rootView: root }, 1, null, false, false, 'test', record, record, record, () => {}, null)
  const settle = () => {
    reconciler.flushSyncWork()
    reconciler.flushPassiveEffects()
    reconciler.flushSyncWork()
  }
  return {
    errors: errors,
    render(content: ReactNode) {
      const element = <RootProviders renderer={renderer} window={window}>{content}</RootProviders>
      reconciler.updateContainerSync(element, fiber, null, null)
      settle()
    },
    act(operation: () => void) {
      nitroRenderer.flushSync(operation)
      settle()
    },
    unmount() {
      reconciler.updateContainerSync(null, fiber, null, null)
      settle()
    },
  }
}

const BREAKPOINTS = { sm: 0, md: 600, lg: 1024 } as const

function SizeProbe({ log }: { log: Readonly<Size>[] }) {
  const size = useWindowSize()
  log.push(size)
  return null
}
function BreakpointProbe({ log, breakpoints = BREAKPOINTS }: { log: string[]; breakpoints?: Record<string, number> }) {
  const breakpoint = useBreakpoint(breakpoints)
  log.push(breakpoint)
  return null
}

test('useWindowSize re-renders on resize, keeps identity for equal sizes, and unsubscribes', () => {
  const win = new FakeWindow(390, 844)
  const app = mount(win.asWindow())
  const log: Readonly<Size>[] = []
  app.render(<SizeProbe log={log} />)
  expect(app.errors).toEqual([])
  expect(log.at(-1)).toEqual({ width: 390, height: 844 })
  expect(win.listeners.size).toBe(1)
  const before = log.length
  const first = log.at(-1)
  app.act(() => win.resize(390, 844))
  expect(log.length).toBe(before)
  expect(log.at(-1)).toBe(first)
  app.act(() => win.resize(844, 390))
  expect(log.at(-1)).toEqual({ width: 844, height: 390 })
  expect(log.length).toBe(before + 1)
  app.unmount()
  expect(win.listeners.size).toBe(0)
  expect(win.removeCalls).toBe(1)
  expect(app.errors).toEqual([])
})

test('useBreakpoint only re-renders when a threshold is crossed', () => {
  const win = new FakeWindow(375, 800)
  const app = mount(win.asWindow())
  const log: string[] = []
  app.render(<BreakpointProbe log={log} />)
  expect(app.errors).toEqual([])
  expect(log).toEqual(['sm'])
  app.act(() => win.resize(599, 800))
  expect(log).toEqual(['sm'])
  app.act(() => win.resize(600, 800))
  expect(log).toEqual(['sm', 'md'])
  app.act(() => win.resize(1023, 800))
  expect(log).toEqual(['sm', 'md'])
  app.act(() => win.resize(1024, 800))
  expect(log).toEqual(['sm', 'md', 'lg'])
  app.act(() => win.resize(300, 800))
  expect(log).toEqual(['sm', 'md', 'lg', 'sm'])
  app.unmount()
  expect(win.listeners.size).toBe(0)
})

test('hooks on one window share one native listener', () => {
  const win = new FakeWindow(700, 900)
  const app = mount(win.asWindow())
  const sizes: Readonly<Size>[] = []
  const names: string[] = []
  app.render(<><SizeProbe log={sizes} /><SizeProbe log={sizes} /><BreakpointProbe log={names} /></>)
  expect(app.errors).toEqual([])
  expect(win.addCalls).toBe(1)
  expect(win.listeners.size).toBe(1)
  app.act(() => win.resize(1100, 900))
  expect(sizes.slice(-2)).toEqual([{ width: 1100, height: 900 }, { width: 1100, height: 900 }])
  expect(names.at(-1)).toBe('lg')
  app.unmount()
  expect(win.removeCalls).toBe(1)
  expect(win.listeners.size).toBe(0)
})

test('a resize between render and subscription is picked up', () => {
  const win = new FakeWindow(390, 844)
  const app = mount(win.asWindow())
  const log: Readonly<Size>[] = []
  function SilentResize() {
    // Runs before the passive subscription effect; no listener exists yet, so nothing is emitted.
    useLayoutEffect(() => { win.width = 1200 }, [])
    return null
  }
  app.render(<><SizeProbe log={log} /><SilentResize /></>)
  expect(app.errors).toEqual([])
  expect(log.at(-1)?.width).toBe(1200)
  app.unmount()
})

test('remounting re-subscribes to the same window', () => {
  const win = new FakeWindow(500, 800)
  const first = mount(win.asWindow())
  const log: string[] = []
  first.render(<BreakpointProbe log={log} />)
  first.unmount()
  expect(win.listeners.size).toBe(0)
  const second = mount(win.asWindow())
  const log2: string[] = []
  second.render(<BreakpointProbe log={log2} />)
  expect(win.addCalls).toBe(2)
  expect(win.listeners.size).toBe(1)
  second.act(() => win.resize(800, 800))
  expect(log2).toEqual(['sm', 'md'])
  second.unmount()
  expect(first.errors).toEqual([])
  expect(second.errors).toEqual([])
})

test('separate windows keep separate stores', () => {
  const winA = new FakeWindow(400, 800)
  const winB = new FakeWindow(1200, 800)
  const appA = mount(winA.asWindow())
  const appB = mount(winB.asWindow())
  const logA: string[] = []
  const logB: string[] = []
  appA.render(<BreakpointProbe log={logA} />)
  appB.render(<BreakpointProbe log={logB} />)
  expect(logA).toEqual(['sm'])
  expect(logB).toEqual(['lg'])
  appA.act(() => winA.resize(700, 800))
  expect(logA).toEqual(['sm', 'md'])
  expect(logB).toEqual(['lg'])
  appA.unmount()
  appB.unmount()
})

test('missing window throws the documented error', () => {
  const app = mount(undefined)
  app.render(<SizeProbe log={[]} />)
  expect(app.errors.length).toBeGreaterThan(0)
  expect(String((app.errors[0] as Error).message)).toContain('NitroUI window root')
  app.unmount()
})

test('breakpoints without a 0 base throw in __DEV__', () => {
  const win = new FakeWindow(400, 800)
  const app = mount(win.asWindow())
  app.render(<BreakpointProbe log={[]} breakpoints={{ md: 600, lg: 1024 }} />)
  expect(app.errors.length).toBeGreaterThan(0)
  expect(String((app.errors[0] as Error).message)).toContain('0-width base breakpoint')
  app.unmount()
  const app2 = mount(win.asWindow())
  app2.render(<BreakpointProbe log={[]} breakpoints={{ sm: 0, md: -5 }} />)
  expect(String((app2.errors[0] as Error).message)).toContain('non-negative finite number')
  app2.unmount()
})
