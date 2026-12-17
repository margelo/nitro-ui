internal import UIKit

final class GestureRecognizerDelegate: NSObject, UIGestureRecognizerDelegate {
  private let shouldBegin: () throws -> Bool

  init<G: HybridGestureRecognizer>(_ gesture: G, shouldBegin: @escaping (G, any HybridViewSpec) throws -> Bool) {
    self.shouldBegin = { [weak gesture] in
      guard let gesture, let view = gesture.owner else { return false }
      return try shouldBegin(gesture, view)
    }
  }

  func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
    do {
      return try shouldBegin()
    } catch {
      UIErrorHandler.report(error)
      return false
    }
  }
}
