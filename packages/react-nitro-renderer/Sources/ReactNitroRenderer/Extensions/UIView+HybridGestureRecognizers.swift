internal import ObjectiveC
internal import UIKit

private var hybridGestureRecognizersKey: UInt8 = 0

extension UIView {
  // UIKit retains recognizers, but does not retain their hybrid callback targets.
  private var hybridGestureRecognizers: [any HybridGestureRecognizerSpec]? {
    get {
      return objc_getAssociatedObject(self, &hybridGestureRecognizersKey) as? [any HybridGestureRecognizerSpec]
    }
    set {
      objc_setAssociatedObject(self, &hybridGestureRecognizersKey, newValue, .OBJC_ASSOCIATION_RETAIN_NONATOMIC)
    }
  }

  func setHybridGestureRecognizers(_ gestureRecognizers: [any HybridGestureRecognizerSpec]?) {
    if let previousGestureRecognizers = hybridGestureRecognizers {
      for gesture in previousGestureRecognizers {
        let recognizer = gesture.gestureRecognizer
        removeGestureRecognizer(recognizer)
      }
    }
    if let gestureRecognizers {
      for gesture in gestureRecognizers {
        let recognizer = gesture.gestureRecognizer
        if let previousView = recognizer.view {
          previousView.hybridGestureRecognizers?.removeAll { $0 === gesture }
        }
        addGestureRecognizer(recognizer)
      }
    }
    hybridGestureRecognizers = gestureRecognizers
  }

  func removeHybridGestureRecognizer(_ gestureRecognizer: UIGestureRecognizer) {
    removeGestureRecognizer(gestureRecognizer)
    hybridGestureRecognizers?.removeAll { $0.gestureRecognizer === gestureRecognizer }
  }
}
