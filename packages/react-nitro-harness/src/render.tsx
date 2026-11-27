import { Fragment, useLayoutEffect, useSyncExternalStore, type ReactNode } from 'react'
import { View } from 'react-nitro-renderer'

type RootState = { element: ReactNode; key: number; version: number }

let state: RootState = { element: null, key: 0, version: 0 }
let committedVersion = 0
let renderedKey = 0
const listeners = new Set<() => void>()
const commitWaiters = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getState() {
  return state
}

// Resolves once the harness root has committed this update on screen.
function update(element: ReactNode, key: number): Promise<void> {
  const version = state.version + 1
  state = { element: element, key: key, version: version }
  for (const listener of listeners) listener()
  return new Promise((resolve) => {
    const check = () => {
      if (committedVersion < version) return
      commitWaiters.delete(check)
      resolve()
    }
    commitWaiters.add(check)
    check()
  })
}

/** The window's root component in a test run. It shows whatever the current test rendered. */
export function HarnessRoot(): ReactNode {
  const current = useSyncExternalStore(subscribe, getState)
  useLayoutEffect(() => {
    committedVersion = current.version
    for (const check of [...commitWaiters]) check()
  }, [current])
  return (
    <View style={{ background: 0xffffffff }} layout={{ flex: 1 }}>
      <Fragment key={current.key}>{current.element}</Fragment>
    </View>
  )
}

/** Controls an element rendered by {@linkcode render}. */
export interface RenderResult {
  /** Renders a new element in place of the old one, keeping component state where React can. */
  rerender(element: ReactNode): Promise<void>
  /** Removes the element. */
  unmount(): Promise<void>
}

/**
 * Renders an element in the app's window, filling the screen, and resolves after React commits it.
 * The harness unmounts it after each test.
 * @example
 * const onPress = fn()
 * await render(<Counter onPress={onPress} />)
 */
export async function render(element: ReactNode): Promise<RenderResult> {
  renderedKey++
  const key = renderedKey
  await update(element, key)
  return {
    rerender: async (next) => {
      if (state.key === key) await update(next, key)
      else throw new Error('Cannot rerender: a later render() replaced this element.')
    },
    unmount: async () => {
      if (state.key === key && state.element !== null) await update(null, key)
    },
  }
}

/** Unmounts the rendered element. The runner calls it after each test. */
export async function cleanup(): Promise<void> {
  if (state.element !== null) await update(null, state.key)
}

/**
 * Calls `callback` until it stops throwing, then returns its result.
 * Rethrows the last error once `timeout` milliseconds pass.
 * @example
 * await waitFor(() => expect(onLoad).toHaveBeenCalled())
 */
export async function waitFor<T>(callback: () => T | Promise<T>, options: { timeout?: number; interval?: number } = {}): Promise<T> {
  const timeout = options.timeout ?? 1000
  const interval = options.interval ?? 50
  const deadline = performance.now() + timeout
  for (;;) {
    try {
      return await callback()
    } catch (error) {
      if (performance.now() >= deadline) throw error
    }
    await new Promise<void>((resolve) => setTimeout(resolve, interval))
  }
}
