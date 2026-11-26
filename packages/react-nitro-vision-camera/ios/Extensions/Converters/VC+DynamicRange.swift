internal import VisionCamera

extension DynamicRange {
  init(_ dynamicRange: VisionCamera::DynamicRange) {
    self.init(
      bitDepth: DynamicRangeBitDepth(dynamicRange.bitDepth),
      colorSpace: ColorSpace(dynamicRange.colorSpace),
      colorRange: ColorRange(dynamicRange.colorRange))
  }
}

extension DynamicRangeBitDepth {
  init(_ bitDepth: VisionCamera::DynamicRangeBitDepth) {
    switch bitDepth {
    case .bit8:
      self = .sdr8Bit
    case .bit10:
      self = .hdr10Bit
    case .unknown:
      self = .unknown
    }
  }
}

extension ColorSpace {
  init(_ colorSpace: VisionCamera::ColorSpace) {
    switch colorSpace {
    case .unknown:
      self = .unknown
    case .srgb:
      self = .srgb
    case .p3D65:
      self = .p3D65
    case .hlgBt2020:
      self = .hlgBt2020
    case .appleLog:
      self = .appleLog
    case .appleLog2:
      self = .appleLog2
    }
  }
}

extension ColorRange {
  init(_ colorRange: VisionCamera::ColorRange) {
    switch colorRange {
    case .unknown:
      self = .unknown
    case .video:
      self = .video
    case .full:
      self = .full
    }
  }
}

extension TargetDynamicRange {
  init?(_ dynamicRange: VisionCamera::DynamicRange) {
    guard let bitDepth = TargetDynamicRangeBitDepth(dynamicRange.bitDepth),
      let colorSpace = TargetColorSpace(dynamicRange.colorSpace),
      let colorRange = TargetColorRange(dynamicRange.colorRange)
    else {
      return nil
    }
    self.init(bitDepth: bitDepth, colorSpace: colorSpace, colorRange: colorRange)
  }

  func toVisionCamera() -> VisionCamera::TargetDynamicRange {
    return VisionCamera::TargetDynamicRange(
      bitDepth: bitDepth.toVisionCamera(),
      colorSpace: colorSpace.toVisionCamera(),
      colorRange: colorRange.toVisionCamera())
  }
}

extension TargetDynamicRangeBitDepth {
  init?(_ bitDepth: VisionCamera::DynamicRangeBitDepth) {
    switch bitDepth {
    case .bit8:
      self = .sdr8Bit
    case .bit10:
      self = .hdr10Bit
    case .unknown:
      return nil
    }
  }

  func toVisionCamera() -> VisionCamera::TargetDynamicRangeBitDepth {
    switch self {
    case .sdr8Bit:
      return .bit8
    case .hdr10Bit:
      return .bit10
    }
  }
}

extension TargetColorSpace {
  init?(_ colorSpace: VisionCamera::ColorSpace) {
    switch colorSpace {
    case .unknown:
      return nil
    case .srgb:
      self = .srgb
    case .p3D65:
      self = .p3D65
    case .hlgBt2020:
      self = .hlgBt2020
    case .appleLog:
      self = .appleLog
    case .appleLog2:
      self = .appleLog2
    }
  }

  func toVisionCamera() -> VisionCamera::TargetColorSpace {
    switch self {
    case .srgb:
      return .srgb
    case .p3D65:
      return .p3D65
    case .hlgBt2020:
      return .hlgBt2020
    case .appleLog:
      return .appleLog
    case .appleLog2:
      return .appleLog2
    case .dolbyVision:
      // Dolby Vision is not supported on iOS
      return .hlgBt2020
    }
  }
}

extension TargetColorRange {
  init?(_ colorRange: VisionCamera::ColorRange) {
    switch colorRange {
    case .unknown:
      return nil
    case .video:
      self = .video
    case .full:
      self = .full
    }
  }

  func toVisionCamera() -> VisionCamera::TargetColorRange {
    switch self {
    case .video:
      return .video
    case .full:
      return .full
    }
  }
}
