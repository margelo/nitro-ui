internal import UIKit

extension AnimationCurve {
  init(_ uiAnimationCurve: UIView.AnimationCurve) {
    switch uiAnimationCurve {
    case .linear:
      self = .linear
    case .easeIn:
      self = .easein
    case .easeOut:
      self = .easeout
    case .easeInOut:
      self = .easeinout
    @unknown default:
      preconditionFailure("Unknown animation curve: \(uiAnimationCurve.rawValue)")
    }
  }

  func toUIAnimationCurve() -> UIView.AnimationCurve {
    switch self {
    case .linear:
      return .linear
    case .easein:
      return .easeIn
    case .easeout:
      return .easeOut
    case .easeinout:
      return .easeInOut
    }
  }
}
