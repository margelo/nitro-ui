internal import NitroModules
internal import VisionCamera

final class HybridCameraSessionConfig: HybridCameraSessionConfigSpec, NativeCameraSessionConfig {
  let sessionConfig: VisionCamera::CameraSessionConfig

  init(config: VisionCamera::CameraSessionConfig) throws {
    self.sessionConfig = config
    try super.init()
  }

  var selectedFPS: Double? {
    return sessionConfig.selectedFPS
  }

  var selectedVideoStabilizationMode: TargetStabilizationMode? {
    return sessionConfig.selectedVideoStabilizationMode.map { TargetStabilizationMode($0) }
  }

  var selectedPreviewStabilizationMode: TargetStabilizationMode? {
    return sessionConfig.selectedPreviewStabilizationMode.map { TargetStabilizationMode($0) }
  }

  var selectedVideoDynamicRange: TargetDynamicRange? {
    return sessionConfig.selectedVideoDynamicRange.flatMap { TargetDynamicRange($0) }
  }

  var isPhotoHDREnabled: Bool {
    return sessionConfig.supportsHighestPhotoQuality
  }

  var nativePixelFormat: PixelFormat {
    return PixelFormat(sessionConfig.nativePixelFormat)
  }

  var autoFocusSystem: AutoFocusSystem {
    return AutoFocusSystem(sessionConfig.autoFocusSystem)
  }

  var isBinned: Bool {
    return sessionConfig.isBinned
  }

  func toString() -> String {
    return sessionConfig.description
  }
}
