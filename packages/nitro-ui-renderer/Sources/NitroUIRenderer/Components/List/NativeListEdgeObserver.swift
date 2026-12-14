internal import NitroModules
internal import UIKit

/// Reports reaching one end of a list once per visit to its threshold and per row count.
struct NativeListEdgeObserver {
  let threshold: CGFloat
  let callback: any Callback<Double, Void>
  private var reportedCount: Int?

  /// A replaced threshold or callback keeps what the previous observer already reported.
  init(threshold: CGFloat, callback: any Callback<Double, Void>, replacing previous: NativeListEdgeObserver?) {
    self.threshold = threshold
    self.callback = callback
    reportedCount = previous?.reportedCount
  }

  mutating func reset() {
    reportedCount = nil
  }

  /// Whether the edge has to be reported for this position.
  /// A resting offset can sit a fraction of a pixel short of the edge, which `tolerance` allows for.
  mutating func reaches(distance: CGFloat, viewport: CGFloat, count: Int, tolerance: CGFloat) -> Bool {
    guard distance <= threshold * viewport + tolerance else {
      reportedCount = nil
      return false
    }
    guard reportedCount != count else { return false }
    reportedCount = count
    return true
  }
}
