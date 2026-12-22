internal import UIKit
internal import NitroModules

/// Keeps content clipping inside the layer that paints the shadow.
protocol ShadowContentHost: UIView {
  var styledContent: UIView { get }
}

func transferShadowContentStyle(from source: UIView, to destination: UIView) {
  let from = source.layer
  let to = destination.layer
  to.cornerRadius = from.cornerRadius
  to.cornerCurve = from.cornerCurve
  to.maskedCorners = from.maskedCorners
  to.borderWidth = from.borderWidth
  to.borderColor = from.borderColor
  destination.clipsToBounds = source.clipsToBounds
  from.cornerRadius = 0
  from.borderWidth = 0
  from.borderColor = nil
  source.clipsToBounds = false
}

struct BoxShadowGeometry: Equatable {
  let bounds: CGRect
  let borderWidth: CGFloat
  let corners: CornerShape
  let displayScale: CGFloat
  let opaqueFill: Bool

  init(bounds: CGRect, borderWidth: CGFloat, corners: CornerShape, displayScale: CGFloat, opaqueFill: Bool) {
    self.bounds = bounds
    self.borderWidth = borderWidth
    self.corners = corners
    self.displayScale = max(displayScale, 1)
    self.opaqueFill = opaqueFill
  }
}

final class NativeBoxShadow {
  let layer = CALayer()
  let options: BoxShadowOptions

  init(options: BoxShadowOptions) throws {
    guard options.offsetX.isFinite, options.offsetY.isFinite, options.spreadDistance.isFinite,
          options.blurRadius.isFinite, options.blurRadius >= 0 else {
      throw RuntimeError("Box shadows require finite lengths and a nonnegative blur radius.")
    }
    let color = try UIColor(rgba: options.color)
    self.options = options
    layer.shadowColor = color.cgColor
    layer.shadowOffset = .zero
    layer.shadowOpacity = 1
    layer.shadowRadius = options.blurRadius / 2
  }

  func update(_ content: BoxShadowGeometry) {
    let box = content.bounds
    layer.contentsScale = content.displayScale
    layer.frame = box
    let inset = options.inset
    let border = inset ? content.borderWidth : 0
    let edge = box.insetBy(dx: border, dy: border)
    guard !edge.isNull, !edge.isEmpty else {
      layer.isHidden = true
      return
    }
    let spread = inset ? -options.spreadDistance : options.spreadDistance
    let expanded = edge.insetBy(dx: -spread, dy: -spread)
    let offset = expanded.offsetBy(dx: options.offsetX, dy: options.offsetY)
    let edgeCorners = content.corners.fitted(to: box.size).mapRadii { max($0 - border, 0) }
    let silhouette = edgeCorners.mapRadii { spreadRadius($0, spread: spread) }.path(in: offset)
    layer.isHidden = !inset && silhouette.isEmpty
    guard !layer.isHidden else { return }
    let padding = ceil(4 * layer.shadowRadius) + 1
    if inset {
      let exterior = edge.insetBy(dx: -padding, dy: -padding)
      let caster = CGPath(rect: exterior, transform: nil)
      layer.shadowPath = caster.subtracting(silhouette)
    } else {
      layer.shadowPath = silhouette
    }
    let shadowExtent = offset.insetBy(dx: -padding, dy: -padding)
    if !inset && (content.opaqueFill || !box.intersects(shadowExtent)) {
      // The opaque background paints over the entire interior knockout.
      layer.mask = nil
      return
    }
    let shape = layer.mask as? CAShapeLayer ?? CAShapeLayer()
    shape.contentsScale = content.displayScale
    let clip = edgeCorners.path(in: edge)
    if inset {
      shape.path = clip
      shape.frame = layer.bounds
    } else {
      // A mask's backing store clips to its own bounds, including the penumbra.
      let extent = shadowExtent
      let outside = CGPath(rect: extent, transform: nil)
      shape.bounds = extent
      shape.position = CGPoint(x: extent.midX, y: extent.midY)
      shape.path = outside.subtracting(clip)
    }
    layer.mask = shape
  }

  private func spreadRadius(_ radius: CGFloat, spread: CGFloat) -> CGFloat {
    let distance = abs(spread)
    if radius >= distance { return radius + spread }
    let ratio = radius / distance
    let correction = pow(1 - ratio, 3)
    return max(0, radius + spread * (1 - correction))
  }
}
