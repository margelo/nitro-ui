internal import NitroModules
internal import VisionCamera

extension CameraSessionConnection {
  func toVisionCamera() throws -> VisionCamera::CameraSessionConnection {
    return VisionCamera::CameraSessionConnection(
      input: try input.toVisionCamera(),
      outputs: try outputs.map { try $0.toVisionCamera() },
      constraints: try constraints.compactMap { try $0.toVisionCamera() },
      initialZoom: initialZoom,
      initialExposureBias: initialExposureBias,
      onSessionConfigSelected: onSessionConfigSelected.map { callback in
        { config in
          reportingErrors {
            callback.callAndForget(try HybridCameraSessionConfig(config: config))
          }
        }
      })
  }
}

extension CameraDeviceOrPosition {
  func toVisionCamera() throws -> VisionCamera::CameraDeviceOrPosition {
    switch self {
    case .first(let device):
      return .device(try device.toVisionCamera())
    case .second(let position):
      return .position(position.toVisionCamera())
    }
  }
}

extension CameraOutputConfiguration {
  func toVisionCamera() throws -> VisionCamera::CameraOutputConfiguration {
    let cameraOutput = try output.toVisionCamera()
    var outputMirrorMode = mirrorMode.toVisionCamera()
    if case .metadata = cameraOutput.mediaType, outputMirrorMode == .on {
      // Metadata connections cannot be mirrored. VisionCamera rejects `.on`, upstream ignored it.
      outputMirrorMode = .off
    }
    return VisionCamera::CameraOutputConfiguration(output: cameraOutput, mirrorMode: outputMirrorMode)
  }
}

extension Constraint {
  /// Returns `nil` for constraints the VisionCamera package does not negotiate.
  func toVisionCamera() throws -> VisionCamera::Constraint? {
    switch self {
    case .first(let constraint):
      return .frameRate(constraint.fps)
    case .second(let constraint):
      return .videoStabilization(constraint.videoStabilizationMode.toVisionCamera())
    case .third(let constraint):
      return .previewStabilization(constraint.previewStabilizationMode.toVisionCamera())
    case .fourth(let constraint):
      return .resolution(try constraint.resolutionBias.toVisionCamera())
    case .fifth(let constraint):
      return .videoDynamicRange(constraint.videoDynamicRange.toVisionCamera())
    case .sixth:
      // TODO: Map this to a constraint without a penalty once VisionCamera's `Constraint` has one.
      //       Photo HDR is not supported on iOS. Dropping it shifts the weights of the constraints before it by one.
      return nil
    case .seventh(let constraint):
      return .pixelFormat(constraint.pixelFormat.toVisionCamera())
    case .eigth(let constraint):
      return .binned(constraint.binned)
    }
  }
}

extension CameraSessionConfiguration {
  func toVisionCamera() -> VisionCamera::CameraSessionConfiguration {
    if #available(iOS 18.0, *) {
      return VisionCamera::CameraSessionConfiguration(
        allowsHapticsAndSystemSoundsPlayback: allowHapticsAndSystemSoundsPlayback,
        allowsBackgroundAudioPlayback: allowBackgroundAudioPlayback)
    }
    return VisionCamera::CameraSessionConfiguration(
      allowsHapticsAndSystemSoundsPlayback: allowHapticsAndSystemSoundsPlayback)
  }
}

extension CameraControllerConfiguration {
  func toVisionCamera() -> VisionCamera::CameraControllerConfiguration {
    return VisionCamera::CameraControllerConfiguration(
      isLowLightBoostEnabled: enableLowLightBoost,
      isSmoothAutoFocusEnabled: enableSmoothAutoFocus,
      isDistortionCorrectionEnabled: enableDistortionCorrection)
  }
}

extension HybridCameraOutputSpec_protocol {
  func toVisionCamera() throws -> any VisionCamera::CameraOutput {
    guard let provider = self as? any NativeCameraOutputProvider else {
      throw RuntimeError("Output \(self) is not of type `NativeCameraOutput`!")
    }
    return provider.cameraOutput
  }
}

extension HybridCameraDeviceSpec_protocol {
  func toVisionCamera() throws -> VisionCamera::CameraDevice {
    guard let nativeDevice = self as? any NativeCameraDevice else {
      throw RuntimeError("CameraDevice \(self) is not of type `NativeCameraDevice`!")
    }
    return nativeDevice.cameraDevice
  }
}
