internal import UIKit
internal import SwiftUI

/// The radius of each corner of a rounded rectangle, in points, and the curve that draws them.
struct CornerShape: Equatable {
  var topLeft: CGFloat
  var topRight: CGFloat
  var bottomRight: CGFloat
  var bottomLeft: CGFloat
  var curve: CALayerCornerCurve

  /// The shape CALayer draws for `cornerRadius` on the corners in `maskedCorners`.
  init(layer: CALayer) {
    let radius = layer.cornerRadius
    let mask = layer.maskedCorners
    topLeft = mask.contains(.layerMinXMinYCorner) ? radius : 0
    topRight = mask.contains(.layerMaxXMinYCorner) ? radius : 0
    bottomRight = mask.contains(.layerMaxXMaxYCorner) ? radius : 0
    bottomLeft = mask.contains(.layerMinXMaxYCorner) ? radius : 0
    curve = layer.cornerCurve
  }

  init(topLeft: CGFloat, topRight: CGFloat, bottomRight: CGFloat, bottomLeft: CGFloat, curve: CALayerCornerCurve) {
    self.topLeft = topLeft
    self.topRight = topRight
    self.bottomRight = bottomRight
    self.bottomLeft = bottomLeft
    self.curve = curve
  }

  func mapRadii(_ transform: (CGFloat) -> CGFloat) -> CornerShape {
    CornerShape(topLeft: transform(topLeft), topRight: transform(topRight), bottomRight: transform(bottomRight),
                bottomLeft: transform(bottomLeft), curve: curve)
  }

  /// Shrinks all radii by the same factor until adjacent ones fit along the side between them, as CSS does.
  func fitted(to size: CGSize) -> CornerShape {
    let ratios = [
      size.width / (topLeft + topRight),
      size.width / (bottomLeft + bottomRight),
      size.height / (topLeft + bottomLeft),
      size.height / (topRight + bottomRight),
    ]
    let scale = ratios.reduce(1) { $1.isFinite ? min($0, $1) : $0 }
    return scale < 1 ? mapRadii { $0 * scale } : self
  }

  /// The outline of `rect` with these corners, fitted to its size.
  func path(in rect: CGRect) -> CGPath {
    guard !rect.isNull, !rect.isEmpty else { return CGMutablePath() }
    let corners = fitted(to: rect.size)
    if corners.topLeft == 0 && corners.topRight == 0 && corners.bottomRight == 0 && corners.bottomLeft == 0 {
      return CGPath(rect: rect, transform: nil)
    }
    if curve == .continuous {
      return corners.continuousPath(in: rect)
    }
    return corners.circularPath(in: rect)
  }

  private func circularPath(in rect: CGRect) -> CGPath {
    let path = CGMutablePath()
    path.move(to: CGPoint(x: rect.minX + topLeft, y: rect.minY))
    path.addArc(tangent1End: CGPoint(x: rect.maxX, y: rect.minY), tangent2End: CGPoint(x: rect.maxX, y: rect.maxY), radius: topRight)
    path.addArc(tangent1End: CGPoint(x: rect.maxX, y: rect.maxY), tangent2End: CGPoint(x: rect.minX, y: rect.maxY), radius: bottomRight)
    path.addArc(tangent1End: CGPoint(x: rect.minX, y: rect.maxY), tangent2End: CGPoint(x: rect.minX, y: rect.minY), radius: bottomLeft)
    path.addArc(tangent1End: CGPoint(x: rect.minX, y: rect.minY), tangent2End: CGPoint(x: rect.maxX, y: rect.minY), radius: topLeft)
    path.closeSubpath()
    return path
  }

  private func continuousPath(in rect: CGRect) -> CGPath {
    if #available(iOS 17, *) {
      let radii = RectangleCornerRadii(topLeading: topLeft, bottomLeading: bottomLeft, bottomTrailing: bottomRight,
                                       topTrailing: topRight)
      return UnevenRoundedRectangle(cornerRadii: radii, style: .continuous).path(in: rect).cgPath
    }
    // iOS 16 has no uneven rounded rectangle. Each quadrant comes from a rectangle rounded with that corner's radius,
    // which can be at most half the shorter side.
    let limit = min(rect.width, rect.height) / 2
    let halfWidth = rect.width / 2
    let halfHeight = rect.height / 2
    let quadrants = [
      (topLeft, CGRect(x: rect.minX, y: rect.minY, width: halfWidth, height: halfHeight)),
      (topRight, CGRect(x: rect.midX, y: rect.minY, width: halfWidth, height: halfHeight)),
      (bottomRight, CGRect(x: rect.midX, y: rect.midY, width: halfWidth, height: halfHeight)),
      (bottomLeft, CGRect(x: rect.minX, y: rect.midY, width: halfWidth, height: halfHeight)),
    ]
    var path: CGPath = CGMutablePath()
    for (radius, quadrant) in quadrants {
      let rounded = RoundedRectangle(cornerRadius: min(radius, limit), style: .continuous).path(in: rect).cgPath
      let piece = rounded.intersection(CGPath(rect: quadrant, transform: nil))
      path = path.union(piece)
    }
    return path
  }
}

/// Draws the fill, border and clip of a view whose rounded corners don't share one radius, which CALayer can't.
final class UnevenCornerLayers {
  private let fillLayer = CAShapeLayer()
  private let borderLayer = CAShapeLayer()
  private let clipLayer = CAShapeLayer()

  init() {
    fillLayer.zPosition = -2
    // Above the children, where CALayer draws its own border.
    borderLayer.zPosition = 10_000
    borderLayer.fillRule = .evenOdd
  }

  /// Call it in a transaction without actions, so paths don't animate in from their previous shapes.
  func update(in content: UIView, shape: CornerShape, fill: CGColor?, borderWidth: CGFloat, borderColor: CGColor?) {
    let layer = content.layer
    let bounds = layer.bounds
    let scale = content.traitCollection.displayScale
    let local = CGRect(origin: .zero, size: bounds.size)
    let outline = shape.path(in: local)
    for shapeLayer in [fillLayer, borderLayer, clipLayer] {
      shapeLayer.contentsScale = scale
      shapeLayer.frame = bounds
    }
    fillLayer.path = outline
    fillLayer.fillColor = fill
    if fillLayer.superlayer !== layer { layer.insertSublayer(fillLayer, at: 0) }

    let width = min(max(borderWidth, 0), min(bounds.width, bounds.height) / 2)
    if width > 0, let borderColor {
      // The inner edge follows radii reduced by the width, like CALayer's own border.
      let ring = CGMutablePath()
      ring.addPath(outline)
      let fitted = shape.fitted(to: local.size)
      ring.addPath(fitted.mapRadii { max($0 - width, 0) }.path(in: local.insetBy(dx: width, dy: width)))
      borderLayer.path = ring
      borderLayer.fillColor = borderColor
      if borderLayer.superlayer !== layer { layer.addSublayer(borderLayer) }
    } else {
      borderLayer.removeFromSuperlayer()
    }

    if content.clipsToBounds {
      clipLayer.path = outline
      if layer.mask !== clipLayer { layer.mask = clipLayer }
    } else if layer.mask === clipLayer {
      layer.mask = nil
    }
  }

  func remove(from content: UIView) {
    fillLayer.removeFromSuperlayer()
    borderLayer.removeFromSuperlayer()
    if content.layer.mask === clipLayer { content.layer.mask = nil }
  }
}
