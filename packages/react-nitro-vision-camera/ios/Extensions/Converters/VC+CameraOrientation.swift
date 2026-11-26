internal import VisionCamera

extension CameraOrientation {
  init(_ orientation: VisionCamera::CameraOrientation) {
    switch orientation {
    case .up:
      self = .up
    case .right:
      self = .right
    case .down:
      self = .down
    case .left:
      self = .left
    }
  }

  func toVisionCamera() -> VisionCamera::CameraOrientation {
    switch self {
    case .up:
      return .up
    case .right:
      return .right
    case .down:
      return .down
    case .left:
      return .left
    }
  }
}
