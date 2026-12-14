import { afterEach, expect, mock, test } from 'bun:test'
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
  private readonly sizeListeners = new Set<(size: Size) => void>()

  constructor() {
    this.view = new FakeView('root')
  }

  addOnKeyboardInsetChangedListener(_listener: (inset: number) => void): ListenerSubscription {
    return { remove: () => {} }
  }

  addOnSafeAreaInsetsChangedListener(_listener: (insets: EdgeInsets) => void): ListenerSubscription {
    return { remove: () => {} }
  }

  addOnSizeChangedListener(listener: (size: Size) => void): ListenerSubscription {
    this.sizeListeners.add(listener)
    return {
      remove: () => {
        this.sizeListeners.delete(listener)
      },
    }
  }

  present(_other: ViewController, _animated: boolean, completion: () => void): void {
    completion()
  }

  dismiss(_animated: boolean, completion: () => void): void {
    completion()
  }

  addOnKeyPressedListener(_key: string, _modifiers: ModifierKey[], _onPress: () => void): ListenerSubscription {
    return { remove: () => {} }
  }

  dispose(): void {}

  equals(other: HybridObject): boolean {
    return other === this
  }
}

const originalConsoleError = console.error

afterEach(() => {
  globalThis.__nitroUIReportUncaughtError = undefined
  console.error = originalConsoleError
})

test('renderRoot forwards uncaught render errors to listeners and native reporter', async () => {
  console.error = mock(() => {})

  const receivedByListener: string[] = []
  const receivedByNative: Array<{ source: string; message: string }> = []

  globalThis.__nitroUIReportUncaughtError = (source: string, message: string) => {
    receivedByNative.push({ source: source, message: message })
  }

  const removeBadListener = addUncaughtErrorListener(() => {
    throw new Error('listener exploded')
  })
  const removeGoodListener = addUncaughtErrorListener((error) => {
    receivedByListener.push(error instanceof Error ? error.message : String(error))
  })

  function BrokenComponent(): null {
    throw new Error('broken OTA render')
  }

  try {
    renderRoot(<BrokenComponent />, new FakeViewController())
    // React schedules onUncaughtError asynchronously after updateContainer.
    await new Promise((resolve) => setTimeout(resolve, 25))
  } finally {
    removeBadListener()
    removeGoodListener()
  }

  expect(receivedByListener).toEqual(['broken OTA render'])
  expect(receivedByNative.length).toBe(1)
  expect(receivedByNative[0]?.source).toBe('ReactRenderer')
  expect(receivedByNative[0]?.message).toContain('broken OTA render')
})

test('addUncaughtErrorListener unsubscribe stops further notifications', async () => {
  console.error = mock(() => {})

  let calls = 0
  const unsubscribe = addUncaughtErrorListener(() => {
    calls += 1
  })
  unsubscribe()

  function BrokenComponent(): null {
    throw new Error('after unsubscribe')
  }

  renderRoot(<BrokenComponent />, new FakeViewController())
  await new Promise((resolve) => setTimeout(resolve, 25))

  expect(calls).toBe(0)
})
