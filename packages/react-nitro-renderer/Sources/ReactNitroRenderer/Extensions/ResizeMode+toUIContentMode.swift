internal import UIKit

extension ResizeMode {
  init?(_ uiContentMode: UIView.ContentMode) {
    switch uiContentMode {
    case .scaleAspectFill:
      self = .cover
    case .scaleAspectFit:
      self = .contain
    case .center:
      self = .center
    case .scaleToFill:
      self = .stretch
    default:
      return nil
    }
  }

  func toUIContentMode() -> UIView.ContentMode {
    switch self {
    case .cover:
      return .scaleAspectFill
    case .contain:
      return .scaleAspectFit
    case .center:
      return .center
    case .stretch:
      return .scaleToFill
    }
  }
}
