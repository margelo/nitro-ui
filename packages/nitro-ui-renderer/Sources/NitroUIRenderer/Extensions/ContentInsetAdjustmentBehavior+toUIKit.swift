internal import UIKit

extension ContentInsetAdjustmentBehavior {
  func toUIKit() -> UIScrollView.ContentInsetAdjustmentBehavior {
    switch self {
    case .automatic:
      return .automatic
    case .scrollableaxes:
      return .scrollableAxes
    case .never:
      return .never
    case .always:
      return .always
    }
  }
}
