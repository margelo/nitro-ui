internal import AVFoundation
internal import CoreLocation
internal import NitroModules
internal import ReactNitroRenderer
internal import UIKit
internal import VisionCamera

extension CapturePhotoSettings {
  /// Options the given output cannot honour are left out, so they are ignored instead of failing the capture.
  func toVisionCamera(
    for output: AVCapturePhotoOutput, isRawCapture: Bool
  ) throws -> VisionCamera::CapturePhotoSettings {
    if enableCameraCalibrationDataDelivery == true {
      throw RuntimeError("`enableCameraCalibrationDataDelivery` is not supported on this PhotoOutput!")
    }
    var supportsShutterSoundSuppression = false
    if #available(iOS 18.0, *) {
      supportsShutterSoundSuppression = output.isShutterSoundSuppressionSupported
    }
    var flash = VisionCamera::FlashMode.off
    if let flashMode, output.supportedFlashModes.contains(flashMode.toAVCaptureDeviceFlashMode()) {
      flash = flashMode.toVisionCamera()
    }
    return VisionCamera::CapturePhotoSettings(
      flashMode: flash,
      isShutterSoundEnabled: supportsShutterSoundSuppression ? enableShutterSound : nil,
      isDepthDataEnabled: enableDepthData,
      isRedEyeReductionEnabled: output.isAutoRedEyeReductionSupported ? enableRedEyeReduction : nil,
      isDistortionCorrectionEnabled: !isRawCapture && output.isContentAwareDistortionCorrectionSupported
        ? enableDistortionCorrection : nil,
      isVirtualDeviceFusionEnabled: output.isVirtualDeviceFusionSupported ? enableVirtualDeviceFusion : nil,
      location: try location?.toCLLocation())
  }
}

extension CapturePhotoCallbacks {
  func toVisionCamera() -> VisionCamera::CapturePhotoCallbacks {
    return VisionCamera::CapturePhotoCallbacks(
      willBeginCapture: onWillBeginCapture.map { callback in { callback.callAndForget() } },
      willCapturePhoto: onWillCapturePhoto.map { callback in { callback.callAndForget() } },
      didCapturePhoto: onDidCapturePhoto.map { callback in { callback.callAndForget() } },
      didReceivePreviewImage: onPreviewImageAvailable.map { callback in
        { (previewImage: UIImage) in
          reportingErrors {
            callback.callAndForget(try HybridImage(uiImage: previewImage))
          }
        }
      })
  }
}

extension HybridLocationSpec_protocol {
  func toCLLocation() throws -> CLLocation {
    guard let nativeLocation = self as? any NativeLocation else {
      throw RuntimeError("Location is not of type `NativeLocation`!")
    }
    return nativeLocation.location
  }
}
