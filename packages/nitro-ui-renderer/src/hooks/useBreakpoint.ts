import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { getWindowSizeStore } from '../windowSizeStore'
import { useWindowContext } from './useWindowSize'

/** Map of string breakpoint names to their minimum window widths in points. */
export type Breakpoints = Readonly<Record<string, number>> & Readonly<Record<number, never>>

interface SortedBreakpoint<Name extends string> {
  readonly name: Name
  readonly minWidth: number
}

function sortBreakpoints<T extends Breakpoints>(
  breakpoints: T,
): readonly SortedBreakpoint<Extract<keyof T, string>>[] {
  const entries: SortedBreakpoint<Extract<keyof T, string>>[] = []
  for (const name in breakpoints) {
    if (!Object.prototype.hasOwnProperty.call(breakpoints, name)) continue
    const minWidth = breakpoints[name]
    if (minWidth === undefined) continue
    if (__DEV__ && (typeof minWidth !== 'number' || !Number.isFinite(minWidth) || minWidth < 0)) {
      throw new Error(`Breakpoint "${name}" must be a non-negative finite number.`)
    }
    entries.push({ name: name, minWidth: minWidth })
  }
  if (entries.length === 0) {
    throw new Error('useBreakpoint requires at least one breakpoint.')
  }
  entries.sort((left, right) => left.minWidth - right.minWidth)
  const first = entries[0]
  if (__DEV__ && first !== undefined && first.minWidth !== 0) {
    throw new Error(
      `useBreakpoint requires a 0-width base breakpoint (smallest defined is "${first.name}": ${first.minWidth}).`,
    )
  }
  return entries
}

function resolveSortedBreakpoint<Name extends string>(
  width: number,
  entries: readonly SortedBreakpoint<Name>[],
): Name {
  const first = entries[0]
  if (first === undefined) {
    throw new Error('useBreakpoint requires at least one breakpoint.')
  }
  let active: Name = first.name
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
 * Breakpoints follow mobile-first `min-width` rules and must include a `0` base entry
 * (checked in development builds; in release builds, widths below the smallest threshold
 * fall back to that smallest breakpoint). Define `breakpoints` as a module-level constant
 * so entries are sorted once.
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
