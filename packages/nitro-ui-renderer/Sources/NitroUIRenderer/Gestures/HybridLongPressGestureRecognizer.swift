internal import NitroModules
internal import UIKit

final class HybridLongPressGestureRecognizer: HybridLongPressGestureRecognizerSpec, HybridGestureRecognizer {
  var gestureRecognizer: UILongPressGestureRecognizer = UILongPressGestureRecognizer()
  weak var owner: (any View)?
  var onLongPress: any Callback<any HybridLongPressGestureRecognizerSpec, Void>?

  override init() throws {
    try super.init()
    let action = #selector(handleLongPress(_:))
    self.gestureRecognizer.addTarget(self, action: action)
  }

  func dispose() {
    onLongPress = nil
    disposeGestureRecognizer()
  }

  var minimumPressDuration: Double {
    get {
      return gestureRecognizer.minimumPressDuration
    }
    set {
      gestureRecognizer.minimumPressDuration = newValue
    }
  }

  var allowableMovement: Double {
    get {
      return Double(gestureRecognizer.allowableMovement)
    }
    set {
      gestureRecognizer.allowableMovement = CGFloat(newValue)
    }
  }

  var numberOfTapsRequired: Double {
    get {
      return Double(gestureRecognizer.numberOfTapsRequired)
    }
    set {
      gestureRecognizer.numberOfTapsRequired = Int(newValue)
    }
  }

  var simultaneousWithScrolling: Bool {
    get { gestureRecognizer.delegate === ScrollingSimultaneity.shared }
    set { gestureRecognizer.delegate = newValue ? ScrollingSimultaneity.shared : nil }
  }

  var numberOfTouchesRequired: Double {
    get {
      return Double(gestureRecognizer.numberOfTouchesRequired)
    }
    set {
      gestureRecognizer.numberOfTouchesRequired = Int(newValue)
    }
  }

  @objc private func handleLongPress(_ recognizer: UILongPressGestureRecognizer) throws {
    if simultaneousWithScrolling, recognizer.state == .changed, ScrollingSimultaneity.isScrolling(around: recognizer.view) {
      // A press that turns into a scroll is cancelled, so lifting the finger doesn't end it as a press.
      recognizer.isEnabled = false
      recognizer.isEnabled = true
      return
    }
    try self.onLongPress?.callSync(self)
  }
}
