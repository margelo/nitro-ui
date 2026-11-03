internal import UIKit

extension HybridGestureRecognizer {
  func disposeGestureRecognizer() {
    gestureRecognizer.removeTarget(self, action: nil)
    let view = gestureRecognizer.view
    view?.removeHybridGestureRecognizer(gestureRecognizer)
  }
}
