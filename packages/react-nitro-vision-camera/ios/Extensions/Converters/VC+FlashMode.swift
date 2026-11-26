internal import AVFoundation
internal import VisionCamera

extension FlashMode {
  func toVisionCamera() -> VisionCamera::FlashMode {
    switch self {
    case .on:
      return .on
    case .off:
      return .off
    case .auto:
      return .auto
    }
  }

  func toAVCaptureDeviceFlashMode() -> AVCaptureDevice.FlashMode {
    switch self {
    case .on:
      return .on
    case .off:
      return .off
    case .auto:
      return .auto
    }
  }
}
