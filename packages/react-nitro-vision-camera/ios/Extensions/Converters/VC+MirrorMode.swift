internal import VisionCamera

extension MirrorMode {
  func toVisionCamera() -> VisionCamera::MirrorMode {
    switch self {
    case .on:
      return .on
    case .off:
      return .off
    case .auto:
      return .auto
    }
  }
}
