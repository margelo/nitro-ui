internal import Foundation
internal import NitroModules
internal import VisionCamera

extension Error {
  /// Nitro reports `String(describing:)` to JS, which drops a `LocalizedError`'s description.
  /// VisionCamera errors that mean the same as an upstream error keep upstream's message.
  func toRuntimeError() -> any Error {
    if self is RuntimeError {
      return self
    }
    if let message = upstreamMessage {
      return RuntimeError(message)
    }
    if let localizedError = self as? any LocalizedError, let description = localizedError.errorDescription {
      return RuntimeError(description)
    }
    return self
  }

  private var upstreamMessage: String? {
    let error: any Error = self
    switch error {
    case VisionCamera::PermissionError.cameraAccessDenied:
      return "Camera Permission not yet granted!"
    case VisionCamera::PermissionError.microphoneAccessDenied:
      return "Audio Permission not yet granted!"
    case VisionCamera::ConfigurationError.multiCamUnsupported:
      return "Failed to create CameraSession - this device does not support multi-cam session! (See .supportsMultiCamSession)"
    case VisionCamera::CameraSessionError.missingRuntimeError:
      return "CameraSession encountered an Error, but the payload didn't contain an `AVCaptureSessionErrorKey`!"
    case VisionCamera::CaptureError.invalidQuality(let quality):
      return "Photo `quality` is not within 0.0 to 1.0 range! (Received: \(quality))"
    case VisionCamera::CaptureError.rawCaptureUnsupported:
      return "This PhotoOutput does not support raw capture (\"dng\" format)! "
        + "Select a Format that contains `dng` in its `supportedPhotoContainerFormats` to capture raw photos."
    case VisionCamera::CaptureError.depthDataUnsupported:
      return "`enableDepthData` is not supported on this PhotoOutput!"
    case VisionCamera::CaptureError.depthDataUnavailableForRawPhoto:
      return "Depth Data is only available in processed photo formats such as JPEG or HEIC - not in RAW/DNG!"
    case VisionCamera::CaptureError.settingsPreparationCancelled:
      return "Settings preparation has been canceled!"
    case VisionCamera::MediaError.frameRenderingFailed:
      return "Failed to render Frame!"
    case VisionCamera::RecordingError.recordingInProgress:
      return "Active recording already in progress!"
    case VisionCamera::RecordingError.notRecording:
      return "Not currently recording!"
    case VisionCamera::RecordingError.pauseRequiresIOS18:
      return "`pauseRecording()` is only available on iOS 18 or above!"
    case VisionCamera::RecordingError.resumeRequiresIOS18:
      return "`resumeRecording()` is only available on iOS 18 or above!"
    case VisionCamera::OrientationError.accelerometerUnavailable:
      return "Cannot listen to device orientation changes - accelerometer is not available!"
    default:
      return nil
    }
  }
}

func withRuntimeErrors<T>(_ body: () throws -> T) throws -> T {
  do {
    return try body()
  } catch {
    throw error.toRuntimeError()
  }
}

func withRuntimeErrors<T>(_ body: () async throws -> T) async throws -> T {
  do {
    return try await body()
  } catch {
    throw error.toRuntimeError()
  }
}
