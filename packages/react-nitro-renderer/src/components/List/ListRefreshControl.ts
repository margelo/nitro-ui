import type { ColorValue } from '../../ColorValue'

/** A platform refresh indicator attached to a vertical List. */
export interface ListRefreshControl {
  /** Called once when the user pulls far enough from the top and releases. */
  onRefresh: () => void
  /** Keep the indicator visible until the refresh operation finishes. */
  refreshing: boolean
  /** Vertical offset of the indicator from its default position, in points. */
  progressViewOffset?: number
  tintColor?: ColorValue
}
