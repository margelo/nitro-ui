internal import NitroModules
internal import UIKit

final class NativeContainerView: UIView {
  var requestedCornerRadius: CGFloat = 0 {
    didSet { updateCornerRadius() }
  }

  private var backgroundGradientLayer: CAGradientLayer?

  override var backgroundColor: UIColor? {
    get { return super.backgroundColor }
    set {
      backgroundGradientLayer?.removeFromSuperlayer()
      backgroundGradientLayer = nil
      super.backgroundColor = newValue
    }
  }

  func setBackgroundGradient(_ gradient: LinearGradientOptions) throws {
    let colors = gradient.colors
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

    let nativeLocations: [NSNumber]?
    if let locations = gradient.locations {
      guard locations.count == colors.count else {
        throw RuntimeError("Gradient locations must match the number of colors.")
      }
      var previous = 0.0
      nativeLocations = try locations.map { location in
        guard location.isFinite && location >= previous && location <= 1 else {
          throw RuntimeError("Gradient locations must be ascending values between zero and one.")
        }
        previous = location
        return NSNumber(value: location)
      }
    } else {
      nativeLocations = nil
    }

    let start = gradient.start ?? Point(x: 0.5, y: 0)
    let end = gradient.end ?? Point(x: 0.5, y: 1)
    guard start.x.isFinite && start.y.isFinite && end.x.isFinite && end.y.isFinite else {
      throw RuntimeError("Gradient start and end coordinates must be finite.")
    }

    CATransaction.begin()
    CATransaction.setDisableActions(true)
    let gradientLayer: CAGradientLayer
    if let backgroundGradientLayer {
      gradientLayer = backgroundGradientLayer
    } else {
      super.backgroundColor = nil
      gradientLayer = CAGradientLayer()
      gradientLayer.frame = bounds
      gradientLayer.masksToBounds = true
      applyCorners(to: gradientLayer)
      layer.insertSublayer(gradientLayer, at: 0)
      backgroundGradientLayer = gradientLayer
    }
    gradientLayer.colors = nativeColors
    gradientLayer.locations = nativeLocations
    gradientLayer.startPoint = CGPoint(x: start.x, y: start.y)
    gradientLayer.endPoint = CGPoint(x: end.x, y: end.y)
    CATransaction.commit()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    updateCornerRadius()
    guard let gradientLayer = backgroundGradientLayer else { return }
    guard gradientLayer.frame != bounds else { return }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    gradientLayer.frame = bounds
    CATransaction.commit()
  }

  private func updateCornerRadius() {
    let shortestSide = min(bounds.width, bounds.height)
    let maximumRadius = shortestSide / 2
    let effectiveRadius = min(requestedCornerRadius, maximumRadius)
    guard layer.cornerRadius != effectiveRadius else { return }
    layer.cornerRadius = effectiveRadius
    updateBackgroundGradientCorners()
  }

  func updateBackgroundGradientCorners() {
    guard let gradientLayer = backgroundGradientLayer else { return }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    applyCorners(to: gradientLayer)
    CATransaction.commit()
  }

  private func applyCorners(to gradientLayer: CAGradientLayer) {
    gradientLayer.cornerRadius = layer.cornerRadius
    gradientLayer.maskedCorners = layer.maskedCorners
    gradientLayer.cornerCurve = layer.cornerCurve
  }
}
