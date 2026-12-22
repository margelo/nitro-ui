internal import NitroModules
internal import UIKit

final class NativeContainerView: UIView, ShadowContentHost {
  private var shadowContent: UIView?
  private var shadows: [NativeBoxShadow] = []
  private var shadowGeometry: BoxShadowGeometry?
  private var opaqueFill = false
  var styledContent: UIView { shadowContent ?? self }

  var requestedCornerRadius: CGFloat = 0 {
    didSet { updateCorners() }
  }

  /// Radii for single corners. A corner without one follows `requestedCornerRadius` and the layer's `maskedCorners`.
  private var cornerRadii: CornerRadii?
  /// The corners drawn last, fitted to the bounds.
  private var drawnCorners: CornerShape?
  private var drawnSize = CGSize.zero
  /// Draws the fill, border and clip while the rounded corners don't share one radius. CALayer draws them otherwise.
  private var unevenCorners: UnevenCornerLayers?

  private var fill: UIColor?

  var borderWidth: CGFloat = 0 {
    didSet { updateBorder() }
  }

  /// Core Animation's default border color. `nil` draws no border.
  var borderColor: CGColor? = UIColor.black.cgColor {
    didSet { updateBorder() }
  }

  var clipsContent: Bool {
    get { styledContent.clipsToBounds }
    set {
      styledContent.clipsToBounds = newValue
      if unevenCorners != nil { updateCorners(force: true) }
    }
  }

  private var backgroundGradientLayer: CAGradientLayer?

  override var backgroundColor: UIColor? {
    get { fill }
    set {
      backgroundGradientLayer?.removeFromSuperlayer()
      backgroundGradientLayer = nil
      fill = newValue
      applyFill()
      if shadowContent != nil { setNeedsLayout() }
      opaqueFill = newValue?.cgColor.alpha == 1
    }
  }

  private func applyFill() {
    // While the corners are uneven, a shape layer paints the fill.
    guard unevenCorners == nil else {
      setContentBackground(nil)
      updateCorners(force: true)
      return
    }
    setContentBackground(fill)
  }

  private func setContentBackground(_ color: UIColor?) {
    if let shadowContent {
      shadowContent.backgroundColor = color
    } else {
      super.backgroundColor = color
    }
  }

  private func updateBorder() {
    if unevenCorners != nil {
      updateCorners(force: true)
    } else {
      styledContent.layer.borderWidth = borderWidth
      styledContent.layer.borderColor = borderColor
    }
    if !shadows.isEmpty { setNeedsLayout() }
  }

  func setCornerRadii(_ radii: CornerRadii?) throws {
    if let radii {
      let values = [radii.topLeft, radii.topRight, radii.bottomLeft, radii.bottomRight].compactMap { $0 }
      guard values.allSatisfy({ $0.isFinite && $0 >= 0 }) else {
        throw RuntimeError("Corner radii must be finite and nonnegative.")
      }
    }
    guard radii != cornerRadii else { return }
    cornerRadii = radii
    updateCorners()
  }

  func setBackgroundGradient(_ gradient: LinearGradientOptions) throws {
    let colors = gradient.colors
    guard colors.count >= 2 else {
      throw RuntimeError("Linear gradients require at least two colors.")
    }
    let nativeColors = try colors.map { value in
      let color = try UIColor(rgba: value)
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
      fill = nil
      applyFill()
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
    unevenCorners?.remove(from: self)
    transferShadowContentStyle(from: self, to: content)
    super.backgroundColor = nil
    if let gradient = backgroundGradientLayer { content.layer.insertSublayer(gradient, at: 0) }
    shadowContent = content
    applyFill()
    return content
  }

  private func removeShadowContent() {
    guard let content = shadowContent else { return }
    for child in content.subviews { addSubview(child) }
    unevenCorners?.remove(from: content)
    transferShadowContentStyle(from: content, to: self)
    if let gradient = backgroundGradientLayer { layer.insertSublayer(gradient, at: 0) }
    content.removeFromSuperview()
    shadowContent = nil
    applyFill()
  }

  private func updateShadowGeometry() {
    guard !shadows.isEmpty else { return }
    let corners = drawnCorners ?? CornerShape(layer: styledContent.layer)
    let next = BoxShadowGeometry(bounds: styledContent.layer.bounds, borderWidth: borderWidth, corners: corners,
                                 displayScale: traitCollection.displayScale, opaqueFill: opaqueFill)
    guard shadowGeometry != next else { return }
    shadowGeometry = next
    for shadow in shadows { shadow.update(next) }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    updateCorners(duringLayout: true)
    guard !shadows.isEmpty || backgroundGradientLayer != nil else { return }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    updateShadowGeometry()
    if let gradientLayer = backgroundGradientLayer, gradientLayer.frame != bounds {
      gradientLayer.frame = bounds
      if drawnCorners != nil { applyCorners(to: gradientLayer) }
    }
    CATransaction.commit()
  }

  override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
    super.traitCollectionDidChange(previousTraitCollection)
    guard previousTraitCollection?.displayScale != traitCollection.displayScale else { return }
    if !shadows.isEmpty { setNeedsLayout() }
    if unevenCorners != nil { updateCorners(force: true) }
  }

  /// Applies the requested corners to the layers. Call it when a corner style, the bounds or what the corners
  /// shape changes.
  /// Inside `layoutSubviews`, pass `duringLayout` so it doesn't ask for another layout pass.
  func updateCorners(force: Bool = false, duringLayout: Bool = false) {
    let content = styledContent.layer
    let size = bounds.size
    let requested = requestedCorners(content)
    if let radius = sharedRadius(requested, mask: content.maskedCorners) {
      // CALayer draws it. Keeping the layer's corner radius lets UIKit animate it.
      if let uneven = unevenCorners {
        unevenCorners = nil
        uneven.remove(from: styledContent)
        applyFill()
        updateBorder()
      }
      let effectiveRadius = min(radius, min(size.width, size.height) / 2)
      let drawn = drawnCorners
      drawnCorners = nil
      guard content.cornerRadius != effectiveRadius || drawn != nil || force else { return }
      content.cornerRadius = effectiveRadius
      cornersDidChange(duringLayout: duringLayout)
      return
    }
    let drawn = requested.fitted(to: size)
    guard force || drawn != drawnCorners || size != drawnSize || unevenCorners == nil else { return }
    drawnCorners = drawn
    drawnSize = size
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    if unevenCorners == nil {
      unevenCorners = UnevenCornerLayers()
      content.cornerRadius = 0
      content.borderWidth = 0
      content.borderColor = nil
      setContentBackground(nil)
    }
    unevenCorners?.update(in: styledContent, shape: drawn, fill: fill?.cgColor, borderWidth: borderWidth,
                          borderColor: borderColor)
    CATransaction.commit()
    cornersDidChange(duringLayout: duringLayout)
  }

  private func requestedCorners(_ layer: CALayer) -> CornerShape {
    let mask = layer.maskedCorners
    let radius = requestedCornerRadius
    func corner(_ single: Double?, _ corner: CACornerMask) -> CGFloat {
      if let single { return CGFloat(single) }
      return mask.contains(corner) ? radius : 0
    }
    return CornerShape(topLeft: corner(cornerRadii?.topLeft, .layerMinXMinYCorner),
                       topRight: corner(cornerRadii?.topRight, .layerMaxXMinYCorner),
                       bottomRight: corner(cornerRadii?.bottomRight, .layerMaxXMaxYCorner),
                       bottomLeft: corner(cornerRadii?.bottomLeft, .layerMinXMaxYCorner),
                       curve: layer.cornerCurve)
  }

  /// The radius CALayer can draw `corners` with: every corner in `mask` has it, and every other corner is square.
  private func sharedRadius(_ corners: CornerShape, mask: CACornerMask) -> CGFloat? {
    let pairs: [(CGFloat, CACornerMask)] = [
      (corners.topLeft, .layerMinXMinYCorner),
      (corners.topRight, .layerMaxXMinYCorner),
      (corners.bottomRight, .layerMaxXMaxYCorner),
      (corners.bottomLeft, .layerMinXMaxYCorner),
    ]
    let radius = pairs.first { mask.contains($0.1) }?.0 ?? 0
    let drawable = pairs.allSatisfy { mask.contains($0.1) ? $0.0 == radius : $0.0 == 0 }
    return drawable ? radius : nil
  }

  private func cornersDidChange(duringLayout: Bool) {
    // The shadows follow the corners in the next layout pass, or in the current one.
    if !shadows.isEmpty && !duringLayout { setNeedsLayout() }
    guard let gradientLayer = backgroundGradientLayer else { return }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    applyCorners(to: gradientLayer)
    CATransaction.commit()
  }

  private func applyCorners(to gradientLayer: CAGradientLayer) {
    if let drawnCorners {
      gradientLayer.cornerRadius = 0
      let mask = gradientLayer.mask as? CAShapeLayer ?? CAShapeLayer()
      mask.frame = gradientLayer.bounds
      mask.path = drawnCorners.path(in: gradientLayer.bounds)
      gradientLayer.mask = mask
      return
    }
    gradientLayer.mask = nil
    gradientLayer.cornerRadius = styledContent.layer.cornerRadius
    gradientLayer.maskedCorners = styledContent.layer.maskedCorners
    gradientLayer.cornerCurve = styledContent.layer.cornerCurve
  }
}
