import { useCallback, useContext, useMemo, useSyncExternalStore } from 'react'
import { WindowContext } from '../contexts/WindowContext'
import { getWindowSizeStore } from '../windowSizeStore'
import { useWindowContext } from './useWindowSize'

const NOOP_UNSUBSCRIBE = () => {}
const NOOP_SUBSCRIBE = () => NOOP_UNSUBSCRIBE
const GET_UNDEFINED = () => undefined

const MISSING_WINDOW_ERROR =
  'This hook must be used inside a NitroUI window root created by registerApp() or renderRoot(element, viewController, window).'

/** Map of string breakpoint names to their minimum window widths in points. */
export type Breakpoints = Readonly<Record<string, number>> & Readonly<Record<number, never>>

interface SortedBreakpoint<Name extends string> {
  readonly name: Name
  readonly minWidth: number
}

type NonEmptyBreakpoints<Name extends string> = readonly [
  SortedBreakpoint<Name>,
  ...SortedBreakpoint<Name>[],
]

function sortBreakpoints<T extends Breakpoints>(
  breakpoints: T,
): NonEmptyBreakpoints<Extract<keyof T, string>> {
  const entries: SortedBreakpoint<Extract<keyof T, string>>[] = []
  for (const name in breakpoints) {
    if (!Object.prototype.hasOwnProperty.call(breakpoints, name)) continue
    const minWidth: unknown = breakpoints[name]
    if (typeof minWidth !== 'number' || !Number.isFinite(minWidth) || minWidth < 0) {
      throw new Error(`Breakpoint "${name}" must be a non-negative finite number.`)
    }
    entries.push({ name: name, minWidth: minWidth })
  }
  entries.sort((left, right) => left.minWidth - right.minWidth)
  const [first, ...rest] = entries
  if (first === undefined) {
    throw new Error('useBreakpoint requires at least one breakpoint.')
  }
  if (first.minWidth !== 0) {
    throw new Error(
      `useBreakpoint requires a 0-width base breakpoint (smallest defined is "${first.name}": ${first.minWidth}).`,
    )
  }
  return [first, ...rest]
}

function resolveSortedBreakpoint<Name extends string>(
  width: number,
  entries: NonEmptyBreakpoints<Name>,
): Name {
  let active: Name = entries[0].name
  for (const entry of entries) {
    if (width >= entry.minWidth) {
      active = entry.name
    } else {
      break
    }
  }
  return active
}

/**
 * Returns the active breakpoint name for the hosting window's width and only re-renders
 * when the window crosses a breakpoint threshold.
 *
 * Breakpoints follow mobile-first `min-width` rules and must include a `0` base entry with
 * non-negative finite thresholds. Define `breakpoints` as a module-level `as const` object
 * or `type` alias so entries are sorted once.
 * @throws When called outside a NitroUI window root or with an empty/invalid breakpoint map.
 */
export function useBreakpoint<T extends Breakpoints>(
  breakpoints: T,
): Extract<keyof T, string> {
  const window = useWindowContext()
  const store = getWindowSizeStore(window)
  const sorted = useMemo(() => sortBreakpoints(breakpoints), [breakpoints])
  const getSnapshot = useCallback(
    () => resolveSortedBreakpoint(store.getSnapshot().width, sorted),
    [store, sorted],
  )
  return useSyncExternalStore(store.subscribe, getSnapshot)
}

/**
 * Like {@linkcode useBreakpoint}, but accepts `undefined` to stay inactive without requiring
 * a hosting window or subscribing to resize events while preserving a fixed hook call order.
 */
export function useOptionalBreakpoint<T extends Breakpoints>(
  breakpoints: T | undefined,
): Extract<keyof T, string> | undefined {
  const window = useContext(WindowContext)
  if (breakpoints !== undefined && window === undefined) {
    throw new Error(MISSING_WINDOW_ERROR)
  }
  const subscription = useMemo(() => {
    if (breakpoints === undefined || window === undefined) {
      return {
        subscribe: NOOP_SUBSCRIBE,
        getSnapshot: GET_UNDEFINED,
      }
    }
    const store = getWindowSizeStore(window)
    const sorted = sortBreakpoints(breakpoints)
    return {
      subscribe: store.subscribe,
      getSnapshot: () => resolveSortedBreakpoint(store.getSnapshot().width, sorted),
    }
  }, [breakpoints, window])
  return useSyncExternalStore(subscription.subscribe, subscription.getSnapshot)
}
