internal import VisionCamera

extension OutputStreamType {
  func toVisionCamera() -> VisionCamera::StreamType {
    switch self {
    case .photo:
      return .photo
    case .video, .stream:
      return .video
    case .depthPhoto:
      return .depthPhoto
    case .depthStream:
      return .depthVideo
    }
  }
}
