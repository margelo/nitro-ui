internal import AVFoundation
internal import UniformTypeIdentifiers
internal import VisionCamera

extension RecorderFileType {
  func toVisionCamera() -> VisionCamera::RecorderFileType {
    switch self {
    case .mp4:
      return .mp4
    case .mov:
      return .mov
    }
  }

  func toUTType() -> UTType {
    switch self {
    case .mp4:
      return .mpeg4Movie
    case .mov:
      return .quickTimeMovie
    }
  }

  func toAVFileType() -> AVFileType {
    switch self {
    case .mp4:
      return .mp4
    case .mov:
      return .mov
    }
  }
}
