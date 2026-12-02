internal import CoreGraphics

extension Point {
  init(_ point: CGPoint) {
    let x = Double(point.x)
    let y = Double(point.y)
    self.init(x: x, y: y)
  }

  var cgPoint: CGPoint {
    let x = CGFloat(self.x)
    let y = CGFloat(self.y)
    return CGPoint(x: x, y: y)
  }
}
