internal import VisionCamera

extension RecordingFinishedReason {
  init(_ reason: VisionCamera::RecordingFinishedReason) {
    switch reason {
    case .stopped:
      self = .stopped
    case .maxDurationReached:
      self = .maxDurationReached
    case .maxFileSizeReached:
      self = .maxFileSizeReached
    }
  }
}
