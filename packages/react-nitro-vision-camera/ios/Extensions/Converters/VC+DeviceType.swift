internal import VisionCamera

extension DeviceType {
  init(_ type: VisionCamera::DeviceType) {
    switch type {
    case .unknown:
      self = .unknown
    case .wideAngle:
      self = .wideAngle
    case .ultraWideAngle:
      self = .ultraWideAngle
    case .telephoto:
      self = .telephoto
    case .dual:
      self = .dual
    case .dualWide:
      self = .dualWide
    case .triple:
      self = .triple
    case .continuity:
      self = .continuity
    case .lidarDepth:
      self = .lidarDepth
    case .trueDepth:
      self = .trueDepth
    case .external:
      self = .external
    }
  }
}
