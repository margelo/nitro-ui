internal import NitroModules
internal import UIKit

final class HybridLongPressGestureRecognizer: HybridLongPressGestureRecognizerSpec, HybridGestureRecognizer {
  var gestureRecognizer: UILongPressGestureRecognizer = UILongPressGestureRecognizer()
  weak var owner: (any HybridViewSpec)?
  var onLongPress: any Callback<(any HybridLongPressGestureRecognizerSpec, any HybridViewSpec), Void>?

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

  var numberOfTouchesRequired: Double {
    get {
      return Double(gestureRecognizer.numberOfTouchesRequired)
    }
    set {
      gestureRecognizer.numberOfTouchesRequired = Int(newValue)
    }
  }

  @objc private func handleLongPress(_ recognizer: UILongPressGestureRecognizer) throws {
    guard let owner else { return }
    try onLongPress?.callSync((self, owner))
  }
}
