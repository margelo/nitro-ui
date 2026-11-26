internal import CoreGraphics

extension Size {
  init(_ cgSize: CGSize) {
    self.init(width: cgSize.width, height: cgSize.height)
  }

  func toCGSize() -> CGSize {
    return CGSize(width: width, height: height)
  }
}
