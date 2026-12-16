internal import NitroModules
internal import UIKit

final class HybridPinchGestureRecognizer: HybridPinchGestureRecognizerSpec, HybridGestureRecognizer {
  let gestureRecognizer = UIPinchGestureRecognizer()
  weak var owner: (any HybridViewSpec)?
  var onPinch: any Callback<(any HybridPinchGestureRecognizerSpec, any HybridViewSpec), Void>?

  override init() throws {
    try super.init()
    gestureRecognizer.addTarget(self, action: #selector(handlePinch))
  }

  var scale: Double {
    return Double(gestureRecognizer.scale)
  }

  var location: Point {
    let center = gestureRecognizer.location(in: gestureRecognizer.view)
    return Point(center)
  }

  @objc private func handlePinch() throws {
    guard let owner else { return }
    try onPinch?.callSync((self, owner))
  }

  func dispose() {
    onPinch = nil
    disposeGestureRecognizer()
  }
}
