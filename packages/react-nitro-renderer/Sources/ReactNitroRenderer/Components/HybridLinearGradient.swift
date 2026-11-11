internal import NitroModules
internal import UIKit

final class HybridLinearGradient: HybridLinearGradientSpec {
  typealias AllowedChildrenType = any View

  let view = GradientView()
  let yogaNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  var colors: [Double] = [] { didSet { needsGradientUpdate = true } }
  var locations: [Double]? { didSet { needsGradientUpdate = true } }
  var start = Point(x: 0.5, y: 0) { didSet { needsGradientUpdate = true } }
  var end = Point(x: 0.5, y: 1) { didSet { needsGradientUpdate = true } }
  private var needsGradientUpdate = true

  override init() throws {
    try super.init()
  }

  func afterUpdate() throws {
    defaultAfterUpdate()
    guard needsGradientUpdate else { return }
    guard colors.count >= 2 else {
      throw RuntimeError("Linear gradients require at least two colors.")
    }
    let nativeColors = try colors.map { value in
      guard let rgba = UInt32(exactly: value) else {
        throw RuntimeError("Gradient colors must be integers in 0xRRGGBBAA format.")
      }
      let color = UIColor(rgba: rgba)
      return color.cgColor
    }
    if let locations {
      guard locations.count == colors.count else {
        throw RuntimeError("Gradient locations must match the number of colors.")
      }
      var previous = 0.0
      for location in locations {
        guard location.isFinite && location >= previous && location <= 1 else {
          throw RuntimeError("Gradient locations must be ascending values between zero and one.")
        }
        previous = location
      }
    }
    guard start.x.isFinite && start.y.isFinite && end.x.isFinite && end.y.isFinite else {
      throw RuntimeError("Gradient start and end coordinates must be finite.")
    }
    let gradient = view.gradient
    gradient.colors = nativeColors
    gradient.locations = locations?.map { NSNumber(value: $0) }
    gradient.startPoint = CGPoint(x: start.x, y: start.y)
    gradient.endPoint = CGPoint(x: end.x, y: end.y)
    needsGradientUpdate = false
  }
}
