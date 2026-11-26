internal import VisionCamera

extension PreviewResizeMode {
  func toVisionCamera() -> VisionCamera::PreviewResizeMode {
    switch self {
    case .cover:
      return .aspectFill
    case .contain:
      return .aspectFit
    }
  }
}
