import { useCallback, useState } from 'react'
import { processColor, type ColorValue } from '../ColorValue'

/** Configures the native pull-to-refresh gesture and indicator. */
export interface RefreshControl {
  /**
   * Called once when the user pulls far enough from the top and releases. Set `refreshing` to true before it
   * returns to keep the indicator visible, because the current value is applied again after each pull.
   */
  onRefresh: () => void
  /** Keep the indicator visible until the refresh operation finishes. */
  refreshing: boolean
  /** Vertical offset of the indicator from its default position, in points. */
  progressViewOffset?: number
  tintColor?: ColorValue
}

/** A refresh control plus the number of pulls the native indicator has started. */
export type HostRefreshControl = RefreshControl & { pulls?: number }

/**
 * UIRefreshControl and SwipeRefreshLayout show their indicator before calling onRefresh. Renders again after
 * each pull so the host applies `refreshing`, even if onRefresh leaves it unchanged.
 */
export function useHostRefreshControl(refreshControl: RefreshControl | undefined): HostRefreshControl | undefined {
  const [pulls, setPulls] = useState(0)
  const onRefresh = refreshControl?.onRefresh
  const handleRefresh = useCallback(() => {
    setPulls((count) => count + 1)
    onRefresh?.()
  }, [onRefresh])
  if (refreshControl === undefined) return undefined
  return { ...refreshControl, onRefresh: handleRefresh, pulls: pulls }
}

interface RefreshControlHost {
  setRefreshControl(onRefresh: () => void, refreshing: boolean, offset: number, tint: number | undefined): void
  clearRefreshControl(): void
}

/** Applies a changed `refreshControl` prop to a native view, skipping an equivalent value. */
export function applyRefreshControl(
  host: RefreshControlHost,
  value: HostRefreshControl | undefined,
  previous: HostRefreshControl | undefined,
  owner: string,
): void {
  if (value === undefined) {
    host.clearRefreshControl()
    return
  }
  const offset = value.progressViewOffset ?? 0
  if (Number.isFinite(offset) === false) {
    throw new RangeError(`${owner} refreshControl progressViewOffset must be finite.`)
  }
  // A pull starts the native indicator, so apply `refreshing` again after one even if it is unchanged.
  if (previous?.onRefresh === value.onRefresh && previous.refreshing === value.refreshing &&
      previous.tintColor === value.tintColor && (previous.progressViewOffset ?? 0) === offset &&
      previous.pulls === value.pulls) return
  const tint = value.tintColor === undefined ? undefined : processColor(value.tintColor)
  host.setRefreshControl(value.onRefresh, value.refreshing, offset, tint)
}
