internal import NitroModules
internal import UIKit

final class NativeContainerView: UIView, ShadowContentHost {
  private var shadowContent: UIView?
  private var shadows: [NativeBoxShadow] = []
  private var shadowGeometry: BoxShadowGeometry?
  private var opaqueFill = false
  var styledContent: UIView { shadowContent ?? self }

  // CALayer draws its own border above its sublayers, so a child could never cover it. A view under the
  // children draws it instead, which follows the container's size and takes part in UIKit animations.
  private var borderView: UIView?

  var borderWidth: CGFloat = 0 {
    didSet {
      updateBorder()
      if !shadows.isEmpty { setNeedsLayout() }
    }
  }

  var borderColor: CGColor? = UIColor.black.cgColor {
    didSet { updateBorder() }
  }

  var requestedCornerRadius: CGFloat = 0 {
    didSet { updateCornerRadius() }
  }

  private var backgroundGradientLayer: CAGradientLayer?

  override var backgroundColor: UIColor? {
    get {
      if let shadowContent { return shadowContent.backgroundColor }
      return super.backgroundColor
    }
    set {
      backgroundGradientLayer?.removeFromSuperlayer()
      backgroundGradientLayer = nil
      if let shadowContent {
        shadowContent.backgroundColor = newValue
        setNeedsLayout()
      } else {
        super.backgroundColor = newValue
      }
      opaqueFill = newValue?.cgColor.alpha == 1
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
      if let shadowContent {
        shadowContent.backgroundColor = nil
      } else {
        super.backgroundColor = nil
      }
      gradientLayer = CAGradientLayer()
      gradientLayer.frame = bounds
      gradientLayer.masksToBounds = true
      applyCorners(to: gradientLayer)
      gradientLayer.zPosition = -2
      styledContent.layer.insertSublayer(gradientLayer, at: 0)
      backgroundGradientLayer = gradientLayer
    }
    opaqueFill = nativeColors.allSatisfy { $0.alpha == 1 }
    setNeedsLayout()
    gradientLayer.colors = nativeColors
    gradientLayer.locations = nativeLocations
    gradientLayer.startPoint = CGPoint(x: start.x, y: start.y)
    gradientLayer.endPoint = CGPoint(x: end.x, y: end.y)
    CATransaction.commit()
  }

  func setBoxShadows(_ options: [BoxShadowOptions]) throws {
    let unchanged = shadows.elementsEqual(options) { $0.options == $1 }
    guard !unchanged else { return }
    let next = try options.map { try NativeBoxShadow(options: $0) }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    for shadow in shadows { shadow.layer.removeFromSuperlayer() }
    shadows = next
    shadowGeometry = nil
    if next.isEmpty {
      removeShadowContent()
    } else {
      let content = installShadowContent()
      // Insets belong between fill and children. Outsets sit below the clipped content surface.
      for shadow in next.reversed() {
        shadow.layer.zPosition = -1
        let parent = shadow.options.inset ? content.layer : layer
        parent.addSublayer(shadow.layer)
      }
      updateShadowGeometry()
    }
    CATransaction.commit()
  }

  private func installShadowContent() -> UIView {
    if let shadowContent { return shadowContent }
    let content = UIView(frame: bounds)
    content.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    let children = subviews
    addSubview(content)
    for child in children { content.addSubview(child) }
    transferShadowContentStyle(from: self, to: content)
    content.backgroundColor = super.backgroundColor
    super.backgroundColor = nil
    if let gradient = backgroundGradientLayer { content.layer.insertSublayer(gradient, at: 0) }
    shadowContent = content
    return content
  }

  private func removeShadowContent() {
    guard let content = shadowContent else { return }
    for child in content.subviews { addSubview(child) }
    transferShadowContentStyle(from: content, to: self)
    super.backgroundColor = content.backgroundColor
    if let gradient = backgroundGradientLayer { layer.insertSublayer(gradient, at: 0) }
    content.removeFromSuperview()
    shadowContent = nil
  }

  private func updateBorder() {
    guard borderWidth > 0 || borderView != nil else { return }
    let layer = (borderView ?? addBorderView()).layer
    layer.borderWidth = borderWidth
    // Without a color the layer draws Core Animation's default black, as the container's own layer did.
    layer.borderColor = borderColor ?? UIColor.black.cgColor
  }

  private func addBorderView() -> UIView {
    let border = UIView()
    // A border added inside an animation block must not grow in from an empty frame.
    UIView.performWithoutAnimation {
      border.frame = styledContent.bounds
      border.autoresizingMask = [.flexibleWidth, .flexibleHeight]
      border.isUserInteractionEnabled = false
      // Above the gradient and inset shadows, below the children.
      border.layer.zPosition = -0.5
      applyCorners(to: border.layer)
      styledContent.insertSubview(border, at: 0)
    }
    borderView = border
    return border
  }

  private func updateShadowGeometry() {
    guard !shadows.isEmpty else { return }
    let next = BoxShadowGeometry(
      layer: styledContent.layer, borderWidth: borderWidth, displayScale: traitCollection.displayScale, opaqueFill: opaqueFill)
    guard shadowGeometry != next else { return }
    shadowGeometry = next
    for shadow in shadows { shadow.update(next) }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    updateCornerRadius()
    guard !shadows.isEmpty || backgroundGradientLayer != nil else { return }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    updateShadowGeometry()
    backgroundGradientLayer?.frame = bounds
    CATransaction.commit()
  }

  override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
    super.traitCollectionDidChange(previousTraitCollection)
    if !shadows.isEmpty && previousTraitCollection?.displayScale != traitCollection.displayScale { setNeedsLayout() }
  }

  private func updateCornerRadius() {
    let shortestSide = min(bounds.width, bounds.height)
    let maximumRadius = shortestSide / 2
    let effectiveRadius = min(requestedCornerRadius, maximumRadius)
    let content = styledContent.layer
    guard content.cornerRadius != effectiveRadius else { return }
    content.cornerRadius = effectiveRadius
    cornersDidChange()
  }

  func cornersDidChange() {
    if let borderView { applyCorners(to: borderView.layer) }
    if !shadows.isEmpty { setNeedsLayout() }
    guard let gradientLayer = backgroundGradientLayer else { return }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    applyCorners(to: gradientLayer)
    CATransaction.commit()
  }

  private func applyCorners(to layer: CALayer) {
    layer.cornerRadius = styledContent.layer.cornerRadius
    layer.maskedCorners = styledContent.layer.maskedCorners
    layer.cornerCurve = styledContent.layer.cornerCurve
  }
}
