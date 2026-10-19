internal import UIKit

extension UIGestureRecognizerState {
  init(_ uiGestureRecognizerState: UIGestureRecognizer.State) {
    switch uiGestureRecognizerState {
    case .possible:
      self = .possible
    case .began:
      self = .began
    case .changed:
      self = .changed
    case .ended:
      self = .ended
    case .cancelled:
      self = .cancelled
    case .failed:
      self = .failed
    @unknown default:
      preconditionFailure("Unknown gesture recognizer state: \(uiGestureRecognizerState.rawValue)")
    }
  }

  func toUIGestureRecognizerState() -> UIGestureRecognizer.State {
    switch self {
    case .possible:
      return .possible
    case .began:
      return .began
    case .changed:
      return .changed
    case .ended:
      return .ended
    case .cancelled:
      return .cancelled
    case .failed:
      return .failed
    }
  }
}
