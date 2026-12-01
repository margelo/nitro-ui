internal import UIKit

/// Lets a gesture recognize together with any scroll view's own pan. It holds no state, so one instance serves every
/// gesture, and the static reference keeps it alive while recognizers hold their delegates weakly.
final class ScrollingSimultaneity: NSObject, UIGestureRecognizerDelegate {
  static let shared = ScrollingSimultaneity()

  func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer,
                         shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool {
    guard let scrollView = other.view as? UIScrollView else { return false }
    return other === scrollView.panGestureRecognizer
  }

  /// Whether a scroll view around `view` is scrolling with a touch right now.
  static func isScrolling(around view: UIView?) -> Bool {
    var current = view?.superview
    while let candidate = current {
      if let scrollView = candidate as? UIScrollView {
        let state = scrollView.panGestureRecognizer.state
        if state == .began || state == .changed { return true }
      }
      current = candidate.superview
    }
    return false
  }
}
