internal import VisionCamera

extension TargetStabilizationMode {
  init(_ mode: VisionCamera::TargetStabilizationMode) {
    switch mode {
    case .off:
      self = .off
    case .auto:
      self = .auto
    case .standard:
      self = .standard
    case .cinematic:
      self = .cinematic
    case .cinematicExtended:
      self = .cinematicExtended
    case .previewOptimized:
      self = .previewOptimized
    case .cinematicExtendedEnhanced:
      self = .cinematicExtendedEnhanced
    case .lowLatency:
      self = .lowLatency
    }
  }

  func toVisionCamera() -> VisionCamera::TargetStabilizationMode {
    switch self {
    case .off:
      return .off
    case .auto:
      return .auto
    case .standard:
      return .standard
    case .cinematic:
      return .cinematic
    case .cinematicExtended:
      return .cinematicExtended
    case .previewOptimized:
      return .previewOptimized
    case .cinematicExtendedEnhanced:
      return .cinematicExtendedEnhanced
    case .lowLatency:
      return .lowLatency
    }
  }
}
