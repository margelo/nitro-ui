internal import VisionCamera

extension PhotoContainerFormat {
  init(_ format: VisionCamera::PhotoContainerFormat) {
    switch format {
    case .unknown:
      self = .unknown
    case .jpeg:
      self = .jpeg
    case .heic:
      self = .heic
    case .dng:
      self = .dng
    case .tiff:
      self = .tiff
    case .dcm:
      self = .dcm
    }
  }
}

extension TargetPhotoContainerFormat {
  func toVisionCamera(quality: Double) -> VisionCamera::TargetPhotoContainerFormat {
    switch self {
    case .jpeg:
      return .jpeg(quality: quality)
    case .heic:
      return .heic(quality: quality)
    case .dng:
      return .dng
    case .native:
      return .automatic(quality: quality)
    }
  }
}
