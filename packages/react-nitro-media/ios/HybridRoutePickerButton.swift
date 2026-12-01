internal import AVKit
internal import NitroModules
internal import ReactNitroRenderer
internal import UIKit

final class HybridRoutePickerButton: HybridRoutePickerButtonSpec {
  typealias AllowedChildrenType = Never

  let view = AVRoutePickerView()
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  override init() throws {
    try super.init()
    view.prioritizesVideoDevices = true
  }

  var tintColor: Double? {
    didSet { view.tintColor = tintColor.map { UIColor(rgba: UInt32($0)) } }
  }

  var activeTintColor: Double? {
    didSet { view.activeTintColor = activeTintColor.map { UIColor(rgba: UInt32($0)) } }
  }
}
