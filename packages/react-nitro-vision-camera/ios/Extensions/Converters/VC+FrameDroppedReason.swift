internal import VisionCamera

extension FrameDroppedReason {
  init(_ reason: VisionCamera::FrameDroppedReason) {
    switch reason {
    case .unknown:
      self = .unknown
    case .frameWasLate:
      self = .frameWasLate
    case .outOfBuffers:
      self = .outOfBuffers
    case .discontinuity:
      self = .discontinuity
    }
  }
}
