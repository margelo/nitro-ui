internal import NitroModules
internal import UIKit

final class HybridContainerView: HybridContainerViewSpec {
  typealias AllowedChildrenType = any View

  let view = NativeContainerView()
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  var cornerRadius: Double {
    get { view.requestedCornerRadius }
    set { view.requestedCornerRadius = newValue }
  }

  // The container stores its border and clipping, because uneven corners draw them with shape layers instead of
  // its layer.
  var borderWidth: Double? {
    get { view.borderWidth }
    set { view.borderWidth = newValue ?? 0 }
  }

  var borderColor: Double? {
    guard let color = view.borderColor, let rgba = UIColor(cgColor: color).rgba else { return nil }
    return Double(rgba)
  }

  func setBorderColor(color: Double?) throws {
    guard let color else {
      view.borderColor = nil
      return
    }
    guard let rgba = UInt32(exactly: color) else {
      throw RuntimeError("Invalid border color \(color): expected an integer between 0 and 0xffffffff in 0xRRGGBBAA format.")
    }
    view.borderColor = UIColor(rgba: rgba).cgColor
  }

  var clipsToBounds: Bool {
    get { view.clipsContent }
    set { view.clipsContent = newValue }
  }

  override init() throws {
    try super.init()
  }

  func setBackgroundGradient(gradient: LinearGradientOptions) throws {
    try view.setBackgroundGradient(gradient)
  }

  func setCornerRadii(radii: CornerRadii?) throws {
    try view.setCornerRadii(radii)
  }

  func setBoxShadows(shadows: [BoxShadowOptions], renderEffectOnAndroid _: Bool?) throws {
    try view.setBoxShadows(shadows)
  }
}
