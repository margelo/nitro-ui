internal import NitroModules
internal import UIKit

final class HybridActivityIndicator: HybridActivityIndicatorSpec {
  typealias AllowedChildrenType = Never

  let view = UIActivityIndicatorView(style: .medium)
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  var indicatorSize: ActivityIndicatorSize = .small {
    didSet { view.style = indicatorSize == .large ? .large : .medium }
  }

  func setIndicatorColor(color: Double?) throws {
    guard let color else {
      view.color = nil
      return
    }
    guard let rgba = UInt32(exactly: color) else {
      throw RuntimeError("Activity indicator color must be a 0xRRGGBBAA integer.")
    }
    view.color = UIColor(rgba: rgba)
  }

  var animating = true {
    didSet {
      if animating {
        view.startAnimating()
      } else {
        view.stopAnimating()
      }
    }
  }

  override init() throws {
    try super.init()
    view.startAnimating()
  }
}
