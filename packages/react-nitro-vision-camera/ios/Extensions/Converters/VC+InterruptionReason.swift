internal import VisionCamera

extension InterruptionReason {
  init(_ reason: VisionCamera::InterruptionReason) {
    switch reason {
    case .unknown:
      self = .unknown
    case .videoDeviceNotAvailableInBackground:
      self = .videoDeviceNotAvailableInBackground
    case .audioDeviceInUseByAnotherClient:
      self = .audioDeviceInUseByAnotherClient
    case .videoDeviceInUseByAnotherClient:
      self = .videoDeviceInUseByAnotherClient
    case .videoDeviceNotAvailableWithMultipleForegroundApps:
      self = .videoDeviceNotAvailableWithMultipleForegroundApps
    case .videoDeviceNotAvailableDueToSystemPressure:
      self = .videoDeviceNotAvailableDueToSystemPressure
    case .sensitiveContentMitigationActivated:
      self = .sensitiveContentMitigationActivated
    }
  }
}
