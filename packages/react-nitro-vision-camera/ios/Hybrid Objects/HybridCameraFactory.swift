internal import NitroModules
internal import VisionCamera

final class HybridCameraFactory: HybridCameraFactorySpec {
  override init() throws {
    try super.init()
  }

  var cameraPermissionStatus: PermissionStatus {
    return PermissionStatus(avStatus: VisionCamera::VisionCamera.cameraPermissionStatus)
  }

  var microphonePermissionStatus: PermissionStatus {
    return PermissionStatus(avStatus: VisionCamera::VisionCamera.microphonePermissionStatus)
  }

  var supportsMultiCamSessions: Bool {
    return VisionCamera::VisionCamera.supportsMultiCamSessions
  }

  func requestCameraPermission() throws -> any Promise<Bool> {
    return .async {
      do {
        return try await VisionCamera::VisionCamera.requestCameraPermission()
      } catch VisionCamera::PermissionError.missingUsageDescription {
        throw RuntimeError(
          "Cannot request Camera Permission - Your Info.plist does not contain a `NSCameraUsageDescription` key!")
      } catch {
        throw error.toRuntimeError()
      }
    }
  }

  func requestMicrophonePermission() throws -> any Promise<Bool> {
    return .async {
      do {
        return try await VisionCamera::VisionCamera.requestMicrophonePermission()
      } catch VisionCamera::PermissionError.missingUsageDescription {
        throw RuntimeError(
          "Cannot request Microphone Permission - Your Info.plist does not contain a `NSMicrophoneUsageDescription` key!")
      } catch {
        throw error.toRuntimeError()
      }
    }
  }

  func createCameraSession(enableMultiCam: Bool) throws -> any Promise<any HybridCameraSessionSpec> {
    return .async {
      let session = try withRuntimeErrors { try VisionCamera::CameraSession(isMultiCamEnabled: enableMultiCam) }
      return try HybridCameraSession(session: session)
    }
  }

  func resolveConstraints(
    device: any HybridCameraDeviceSpec,
    outputConfigurations: [CameraOutputConfiguration],
    constraints: [Constraint],
    requiresMultiCam: Bool?
  ) throws -> any Promise<any HybridCameraSessionConfigSpec> {
    return .async {
      let config = try await withRuntimeErrors {
        try await VisionCamera::VisionCamera.resolve(
          try constraints.compactMap { try $0.toVisionCamera() },
          for: try device.toVisionCamera(),
          outputs: try outputConfigurations.map { try $0.toVisionCamera() },
          requiresMultiCam: requiresMultiCam == true)
      }
      return try HybridCameraSessionConfig(config: config)
    }
  }

  func createDeviceFactory() throws -> any Promise<any HybridCameraDeviceFactorySpec> {
    return .async {
      return try HybridCameraDeviceFactory()
    }
  }

  func createPhotoOutput(options: PhotoOutputOptions) throws -> any HybridCameraPhotoOutputSpec {
    return try HybridCameraPhotoOutput(options: options)
  }

  func createVideoOutput(options: VideoOutputOptions) throws -> any HybridCameraVideoOutputSpec {
    return try HybridCameraVideoOutput(options: options)
  }

  func createFrameOutput(options: FrameOutputOptions) throws -> any HybridCameraFrameOutputSpec {
    return try HybridCameraFrameOutput(options: options)
  }

  func createDepthFrameOutput(options: DepthFrameOutputOptions) throws -> any HybridCameraDepthFrameOutputSpec {
    return try HybridCameraDepthFrameOutput(options: options)
  }

  func createPreviewOutput() throws -> any HybridCameraPreviewOutputSpec {
    return try HybridCameraPreviewOutput()
  }

  func createObjectOutput(options: ObjectOutputOptions) throws -> any HybridCameraObjectOutputSpec {
    return try HybridCameraObjectOutput(options: options)
  }

  func createOutputSynchronizer(
    outputs: [any HybridCameraOutputSpec]
  ) throws -> any HybridCameraOutputSynchronizerSpec {
    return try HybridCameraOutputSynchronizer(outputs: outputs)
  }

  func createZoomGestureController() throws -> any HybridZoomGestureControllerSpec {
    return try HybridZoomGestureController()
  }

  func createTapToFocusGestureController() throws -> any HybridTapToFocusGestureControllerSpec {
    return try HybridTapToFocusGestureController()
  }

  func createOrientationManager(orientationSource: OrientationSource) throws -> any HybridOrientationManagerSpec {
    switch orientationSource {
    case .interface:
      return try HybridOrientationManager(manager: VisionCamera::InterfaceOrientationManager())
    case .device:
      return try HybridOrientationManager(manager: VisionCamera::DeviceOrientationManager())
    }
  }

  func createFrameRenderer() throws -> any HybridFrameRendererSpec {
    return try HybridFrameRenderer()
  }

  func createNormalizedMeteringPoint(x: Double, y: Double, size: Double?) throws -> any HybridMeteringPointSpec {
    return try HybridMeteringPoint(normalizedX: x, normalizedY: y, normalizedSize: size ?? 0.1)
  }
}
