internal import VisionCamera

extension AutoFocusSystem {
  init(_ autoFocusSystem: VisionCamera::AutoFocusSystem) {
    switch autoFocusSystem {
    case .none:
      self = .none
    case .contrastDetection:
      self = .contrastDetection
    case .phaseDetection:
      self = .phaseDetection
    }
  }
}
