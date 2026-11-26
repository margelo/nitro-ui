internal import AVFoundation

extension FocusMode {
  init(mode: AVCaptureDevice.FocusMode) {
    switch mode {
    case .locked:
      self = .locked
    case .autoFocus:
      self = .autoFocus
    case .continuousAutoFocus:
      self = .continuousAutoFocus
    @unknown default:
      self = .autoFocus
    }
  }
}
