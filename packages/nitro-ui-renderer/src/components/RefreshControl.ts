import { processColor, type ColorValue } from '../ColorValue'

/** Configures the native pull-to-refresh gesture and indicator. */
export interface RefreshControl {
  /** Called once when the user pulls far enough from the top and releases. */
  onRefresh: () => void
  /** Keep the indicator visible until the refresh operation finishes. */
  refreshing: boolean
  /** Vertical offset of the indicator from its default position, in points. */
  progressViewOffset?: number
  tintColor?: ColorValue
}

interface RefreshControlHost {
  setRefreshControl(onRefresh: () => void, refreshing: boolean, offset: number, tint: number | undefined): void
  clearRefreshControl(): void
}

/** Applies a changed `refreshControl` prop to a native view, skipping an equivalent value. */
export function applyRefreshControl(
  host: RefreshControlHost,
  value: RefreshControl | undefined,
  previous: RefreshControl | undefined,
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
  if (previous?.onRefresh === value.onRefresh && previous.refreshing === value.refreshing &&
      previous.tintColor === value.tintColor && (previous.progressViewOffset ?? 0) === offset) return
  const tint = value.tintColor === undefined ? undefined : processColor(value.tintColor)
  host.setRefreshControl(value.onRefresh, value.refreshing, offset, tint)
}
