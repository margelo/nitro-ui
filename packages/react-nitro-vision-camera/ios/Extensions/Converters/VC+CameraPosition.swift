internal import VisionCamera

extension CameraPosition {
  init(_ position: VisionCamera::CameraPosition) {
    switch position {
    case .external:
      self = .external
    case .front:
      self = .front
    case .back:
      self = .back
    case .unspecified:
      self = .unspecified
    }
  }
}

extension TargetCameraPosition {
  func toVisionCamera() -> VisionCamera::TargetCameraPosition {
    switch self {
    case .external:
      return .external
    case .front:
      return .front
    case .back:
      return .back
    }
  }
}
