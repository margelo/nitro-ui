internal import AVFoundation

extension ExposureMode {
  init(mode: AVCaptureDevice.ExposureMode) {
    switch mode {
    case .locked:
      self = .locked
    case .autoExpose:
      self = .autoExposure
    case .continuousAutoExposure:
      self = .continuousAutoExposure
    case .custom:
      self = .custom
    @unknown default:
      self = .custom
    }
  }
}
