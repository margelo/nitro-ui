internal import VisionCamera

extension OrientationSource {
  init(_ source: VisionCamera::OrientationSource) {
    switch source {
    case .interface:
      self = .interface
    case .device:
      self = .device
    }
  }
}
