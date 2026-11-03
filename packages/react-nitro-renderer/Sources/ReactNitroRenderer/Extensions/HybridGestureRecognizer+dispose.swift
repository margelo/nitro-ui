internal import UIKit

extension HybridGestureRecognizer {
  func disposeGestureRecognizer() {
    let recognizer = gestureRecognizer
    recognizer.removeTarget(self, action: nil)
    let view = recognizer.view
    view?.removeGestureRecognizer(recognizer)
    owner?.gestureRecognizers.removeAll { $0.gestureRecognizer === recognizer }
    owner = nil
  }
}
