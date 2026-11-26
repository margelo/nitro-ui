internal import CoreGraphics

extension Point {
  init(_ cgPoint: CGPoint) {
    self.init(x: cgPoint.x, y: cgPoint.y)
  }

  func toCGPoint() -> CGPoint {
    return CGPoint(x: x, y: y)
  }
}
