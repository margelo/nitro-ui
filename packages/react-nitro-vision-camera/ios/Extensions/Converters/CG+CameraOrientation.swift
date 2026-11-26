internal import ImageIO

extension CameraOrientation {
  func toCGOrientation(isMirrored: Bool) -> CGImagePropertyOrientation {
    switch self {
    case .up:
      return isMirrored ? .upMirrored : .up
    case .down:
      return isMirrored ? .downMirrored : .down
    case .left:
      return isMirrored ? .leftMirrored : .left
    case .right:
      return isMirrored ? .rightMirrored : .right
    }
  }
}
