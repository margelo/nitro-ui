internal import AVFoundation

extension WhiteBalanceMode {
  init(mode: AVCaptureDevice.WhiteBalanceMode) {
    switch mode {
    case .locked:
      self = .locked
    case .autoWhiteBalance:
      self = .autoWhiteBalance
    case .continuousAutoWhiteBalance:
      self = .continuousAutoWhiteBalance
    @unknown default:
      self = .autoWhiteBalance
    }
  }
}
