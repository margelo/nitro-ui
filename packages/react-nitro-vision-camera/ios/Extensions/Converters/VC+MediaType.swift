internal import VisionCamera

extension MediaType {
  init(_ type: VisionCamera::MediaType) {
    switch type {
    case .video:
      self = .video
    case .depth:
      self = .depth
    case .metadata:
      self = .metadata
    case .other:
      self = .other
    }
  }
}
