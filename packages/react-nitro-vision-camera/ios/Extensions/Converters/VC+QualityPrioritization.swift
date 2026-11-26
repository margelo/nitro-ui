internal import VisionCamera

extension QualityPrioritization {
  func toVisionCamera() -> VisionCamera::QualityPrioritization {
    switch self {
    case .speed:
      return .speed
    case .balanced:
      return .balanced
    case .quality:
      return .quality
    }
  }
}
