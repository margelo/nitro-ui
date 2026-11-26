internal import AVFoundation

extension TorchMode {
  init(mode: AVCaptureDevice.TorchMode) {
    switch mode {
    case .off:
      self = .off
    case .on:
      self = .on
    case .auto:
      self = .off
    @unknown default:
      self = .off
    }
  }

  func toAVTorchMode() -> AVCaptureDevice.TorchMode {
    switch self {
    case .off:
      return .off
    case .on:
      return .on
    }
  }
}
