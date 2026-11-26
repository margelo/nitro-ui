internal import VisionCamera

extension FocusOptions {
  func toVisionCamera() -> VisionCamera::FocusOptions {
    return VisionCamera::FocusOptions(
      responsiveness: responsiveness?.toVisionCamera() ?? .snappy,
      adaptiveness: adaptiveness?.toVisionCamera() ?? .continuous,
      modes: modes?.map { $0.toVisionCamera() },
      reset: autoResetAfter?.toFocusReset() ?? .after(5))
  }
}

extension FocusResponsiveness {
  func toVisionCamera() -> VisionCamera::FocusResponsiveness {
    switch self {
    case .steady:
      return .steady
    case .snappy:
      return .snappy
    }
  }
}

extension SceneAdaptiveness {
  func toVisionCamera() -> VisionCamera::SceneAdaptiveness {
    switch self {
    case .continuous:
      return .continuous
    case .locked:
      return .locked
    }
  }
}

extension MeteringMode {
  func toVisionCamera() -> VisionCamera::MeteringMode {
    switch self {
    case .ae:
      return .ae
    case .af:
      return .af
    case .awb:
      return .awb
    }
  }
}

extension Variant_NullType_Double {
  func toFocusReset() -> VisionCamera::FocusReset {
    switch self {
    case .first:
      return .never
    case .second(let seconds):
      return .after(seconds)
    }
  }
}
