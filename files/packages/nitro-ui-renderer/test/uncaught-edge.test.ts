import { afterEach, expect, mock, test } from 'bun:test'
import { Component, createElement } from 'react'
import type { HybridObject } from 'nitro-core'
import type { EdgeInsets } from '../src/specs/EdgeInsets'
import type { ListenerSubscription } from '../src/specs/ListenerSubscription'
import type { Size } from '../src/specs/Size'
import type { ModifierKey, ViewController } from '../src/specs/ViewController.nitro'
import { FakeView } from './listHarness'

const { addUncaughtErrorListener, renderRoot } = await import('../src/renderRoot')

class FakeViewController implements ViewController {
  readonly view: FakeView
  readonly keyboardInset = 0
  readonly memorySize = 0
  readonly name = 'FakeViewController'
  constructor() { this.view = new FakeView('root') }
  addOnKeyboardInsetChangedListener(_l: (inset: number) => void): ListenerSubscription { return { remove: () => {} } }
  addOnSafeAreaInsetsChangedListener(_l: (insets: EdgeInsets) => void): ListenerSubscription { return { remove: () => {} } }
  addOnSizeChangedListener(_l: (size: Size) => void): ListenerSubscription { return { remove: () => {} } }
  present(_o: ViewController, _a: boolean, completion: () => void): void { completion() }
  dismiss(_a: boolean, completion: () => void): void { completion() }
  addOnKeyPressedListener(_k: string, _m: ModifierKey[], _p: () => void): ListenerSubscription { return { remove: () => {} } }
  dispose(): void {}
  equals(other: HybridObject): boolean { return other === this }
}

const g = globalThis as any
const originalConsoleError = console.error
afterEach(() => {
  g.__nitroUIReportUncaughtError = undefined
  console.error = originalConsoleError
})

class Boundary extends Component<{ children?: any }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

const wait = () => new Promise((r) => setTimeout(r, 30))

test('error caught by an error boundary is NOT reported to native or listeners', async () => {
  console.error = mock(() => {})
  const native: string[] = []
  const listened: unknown[] = []
  g.__nitroUIReportUncaughtError = (s: string, m: string) => { native.push(`${s}|${m}`) }
  const off = addUncaughtErrorListener((e) => { listened.push(e) })
  function Broken(): null { throw new Error('caught by boundary') }
  try {
    renderRoot(createElement(Boundary, null, createElement(Broken)), new FakeViewController())
    await wait()
  } finally { off() }
  console.log('boundary native=', JSON.stringify(native), 'listened=', listened.length)
  expect(native).toEqual([])
  expect(listened.length).toBe(0)
})

test('non-Error thrown value is stringified for native reporter', async () => {
  console.error = mock(() => {})
  const native: Array<[string, string]> = []
  const listened: unknown[] = []
  g.__nitroUIReportUncaughtError = (s: string, m: string) => { native.push([s, m]) }
  const off = addUncaughtErrorListener((e) => { listened.push(e) })
  function Broken(): null { throw 'plain string failure' }
  try {
    renderRoot(createElement(Broken), new FakeViewController())
    await wait()
  } finally { off() }
  console.log('string native=', JSON.stringify(native), 'listened=', JSON.stringify(listened))
  expect(native).toEqual([['ReactRenderer', 'plain string failure']])
  expect(listened).toEqual(['plain string failure'])
})

test('listeners still run when no native reporter is installed', async () => {
  console.error = mock(() => {})
  g.__nitroUIReportUncaughtError = undefined
  const listened: string[] = []
  const off = addUncaughtErrorListener((e) => { listened.push(e instanceof Error ? e.message : String(e)) })
  function Broken(): null { throw new Error('no native reporter') }
  try {
    renderRoot(createElement(Broken), new FakeViewController())
    await wait()
  } finally { off() }
  console.log('no-native listened=', JSON.stringify(listened))
  expect(listened).toEqual(['no native reporter'])
})
