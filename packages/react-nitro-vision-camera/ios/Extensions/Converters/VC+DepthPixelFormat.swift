internal import NitroModules
internal import VisionCamera

extension DepthPixelFormat {
  init(_ pixelFormat: VisionCamera::DepthPixelFormat) {
    switch pixelFormat {
    case .unknown:
      self = .unknown
    case .depth16Bit:
      self = .depth16Bit
    case .depth32Bit:
      self = .depth32Bit
    case .disparity16Bit:
      self = .disparity16Bit
    case .disparity32Bit:
      self = .disparity32Bit
    }
  }

  func toVisionCamera() throws -> VisionCamera::DepthPixelFormat {
    switch self {
    case .unknown:
      return .unknown
    case .depth16Bit:
      return .depth16Bit
    case .depth32Bit:
      return .depth32Bit
    case .disparity16Bit:
      return .disparity16Bit
    case .disparity32Bit:
      return .disparity32Bit
    case .depthPointCloud32Bit:
      throw RuntimeError("DepthPixelFormat \"depth-point-cloud-32-bit\" is not supported on iOS!")
    }
  }
}

extension DepthDataAccuracy {
  init(_ accuracy: VisionCamera::DepthDataAccuracy) {
    switch accuracy {
    case .unknown:
      self = .unknown
    case .relative:
      self = .relative
    case .absolute:
      self = .absolute
    }
  }
}

extension DepthDataQuality {
  init(_ quality: VisionCamera::DepthDataQuality) {
    switch quality {
    case .unknown:
      self = .unknown
    case .low:
      self = .low
    case .high:
      self = .high
    }
  }
}
