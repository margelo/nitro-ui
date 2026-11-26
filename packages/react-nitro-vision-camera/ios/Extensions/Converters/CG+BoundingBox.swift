internal import CoreGraphics

extension BoundingBox {
  init(_ cgRect: CGRect) {
    self.init(x: cgRect.minX, y: cgRect.minY, width: cgRect.width, height: cgRect.height)
  }
}
