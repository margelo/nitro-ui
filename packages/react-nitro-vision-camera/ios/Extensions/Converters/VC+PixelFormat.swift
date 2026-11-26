internal import VisionCamera

extension PixelFormat {
  init(_ pixelFormat: VisionCamera::PixelFormat) {
    switch pixelFormat {
    case .yuv4208BitVideo:
      self = .yuv4208BitVideo
    case .yuv4208BitFull:
      self = .yuv4208BitFull
    case .yuv42010BitVideo:
      self = .yuv42010BitVideo
    case .yuv42010BitFull:
      self = .yuv42010BitFull
    case .yuv4228BitVideo:
      self = .yuv4228BitVideo
    case .yuv4228BitFull:
      self = .yuv4228BitFull
    case .yuv42210BitVideo:
      self = .yuv42210BitVideo
    case .yuv42210BitFull:
      self = .yuv42210BitFull
    case .yuv4448BitVideo:
      self = .yuv4448BitVideo
    case .yuv4448BitFull:
      self = .yuv4448BitFull
    case .rgbBgra8Bit:
      self = .rgbBgra8Bit
    case .rgbRgba8Bit:
      self = .rgbRgba8Bit
    case .rgbRgb8Bit:
      self = .rgbRgb8Bit
    case .rawBayerPacked9612Bit:
      self = .rawBayerPacked9612Bit
    case .rawBayerUnpacked16Bit:
      self = .rawBayerUnpacked16Bit
    case .depth16Bit:
      self = .depth16Bit
    case .depth32Bit:
      self = .depth32Bit
    case .disparity16Bit:
      self = .disparity16Bit
    case .disparity32Bit:
      self = .disparity32Bit
    default:
      self = .unknown
    }
  }

  func toVisionCamera() -> VisionCamera::PixelFormat {
    switch self {
    case .yuv4208BitVideo:
      return .yuv4208BitVideo
    case .yuv4208BitFull:
      return .yuv4208BitFull
    case .yuv42010BitVideo:
      return .yuv42010BitVideo
    case .yuv42010BitFull:
      return .yuv42010BitFull
    case .yuv4228BitVideo:
      return .yuv4228BitVideo
    case .yuv4228BitFull:
      return .yuv4228BitFull
    case .yuv42210BitVideo:
      return .yuv42210BitVideo
    case .yuv42210BitFull:
      return .yuv42210BitFull
    case .yuv4448BitVideo:
      return .yuv4448BitVideo
    case .yuv4448BitFull:
      return .yuv4448BitFull
    case .rgbBgra8Bit:
      return .rgbBgra8Bit
    case .rgbRgba8Bit:
      return .rgbRgba8Bit
    case .rgbRgb8Bit:
      return .rgbRgb8Bit
    case .rawBayerPacked9612Bit:
      return .rawBayerPacked9612Bit
    case .rawBayerUnpacked16Bit:
      return .rawBayerUnpacked16Bit
    case .depth16Bit:
      return .depth16Bit
    case .depth32Bit:
      return .depth32Bit
    case .disparity16Bit:
      return .disparity16Bit
    case .disparity32Bit:
      return .disparity32Bit
    case .depthPointCloud32Bit, .private, .unknown:
      return .unknown
    }
  }
}

extension TargetVideoPixelFormat {
  func toVisionCamera() -> VisionCamera::TargetVideoPixelFormat {
    switch self {
    case .native:
      return .native
    case .yuv:
      return .pixelFormat(.yuv4208BitFull)
    case .rgb:
      return .pixelFormat(.rgbBgra8Bit)
    }
  }
}
