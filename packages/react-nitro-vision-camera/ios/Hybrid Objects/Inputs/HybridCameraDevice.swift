internal import AVFoundation
internal import NitroModules
internal import VisionCamera

final class HybridCameraDevice: HybridCameraDeviceSpec, NativeCameraDevice {
  let cameraDevice: VisionCamera::CameraDevice

  // Property getters that cannot throw create this (`cameraDevices`, `physicalDevices`, `controller.device`).
  init(device: VisionCamera::CameraDevice) {
    self.cameraDevice = device
    try! super.init()
  }

  var id: String {
    return cameraDevice.id
  }
  var modelID: String {
    return cameraDevice.modelID
  }
  var localizedName: String {
    return cameraDevice.localizedName
  }
  var manufacturer: String {
    return cameraDevice.manufacturer
  }
  var type: DeviceType {
    return DeviceType(cameraDevice.type)
  }
  var position: CameraPosition {
    return CameraPosition(cameraDevice.position)
  }
  lazy var physicalDevices: [any HybridCameraDeviceSpec] =
    cameraDevice.physicalDevices.map { HybridCameraDevice(device: $0) }
  var isVirtualDevice: Bool {
    return cameraDevice.isVirtualDevice
  }

  lazy var supportedPixelFormats: [PixelFormat] = {
    var formats: [PixelFormat] = []
    for format in cameraDevice.supportedPixelFormats.map({ PixelFormat($0) }) where !formats.contains(format) {
      formats.append(format)
    }
    return formats
  }()
  let supportsPhotoHDR: Bool = false
  lazy var supportedVideoDynamicRanges: [DynamicRange] =
    cameraDevice.supportedVideoDynamicRanges.map { DynamicRange($0) }
  lazy var supportedFPSRanges: [Range] =
    cameraDevice.supportedFrameRateRanges.map { Range(min: $0.lowerBound, max: $0.upperBound) }
  let supportsPreviewImage: Bool = true
  let supportsSpeedQualityPrioritization: Bool = true

  var focalLength: Double? {
    guard #available(iOS 26.0, *) else {
      return nil
    }
    return cameraDevice.focalLength
  }
  var lensAperture: Double {
    return cameraDevice.lensAperture
  }
  var isContinuityCamera: Bool {
    return cameraDevice.isContinuityCamera
  }
  var companionDeskViewCamera: (any HybridCameraDeviceSpec)? {
    return cameraDevice.companionDeskViewCamera.map { HybridCameraDevice(device: $0) }
  }
  var mediaTypes: [MediaType] {
    return cameraDevice.mediaTypes.map { MediaType($0) }
  }

  var supportsFocusMetering: Bool {
    return cameraDevice.supportsFocusMetering
  }
  var supportsFocusLocking: Bool {
    return cameraDevice.supportsCustomLensPosition
  }
  var supportsSmoothAutoFocus: Bool {
    return cameraDevice.supportsSmoothAutoFocus
  }

  var supportsExposureMetering: Bool {
    return cameraDevice.supportsExposureMetering
  }
  var supportsExposureLocking: Bool {
    return cameraDevice.supportsCustomExposure
  }
  let supportsExposureBias: Bool = true
  var minExposureBias: Double {
    return cameraDevice.minExposureBias
  }
  var maxExposureBias: Double {
    return cameraDevice.maxExposureBias
  }

  var supportsWhiteBalanceMetering: Bool {
    return cameraDevice.supportsWhiteBalanceMetering
  }
  var maxWhiteBalanceGain: Double {
    return Double(cameraDevice.maxWhiteBalanceGain)
  }
  var supportsWhiteBalanceLocking: Bool {
    return cameraDevice.supportsCustomWhiteBalanceGains
  }

  var hasFlash: Bool {
    return cameraDevice.hasFlash
  }
  var hasTorch: Bool {
    return cameraDevice.hasTorch
  }
  var supportsTorchStrength: Bool {
    return cameraDevice.hasTorch
  }
  // AVCaptureDevice.setTorchModeOn(level:) accepts levels in (0, 1].
  let minTorchStrength: Double = 0.001
  let maxTorchStrength: Double = 1.0

  var supportsLowLightBoost: Bool {
    return cameraDevice.supportsLowLightBoost
  }
  var minZoom: Double {
    return cameraDevice.minZoom
  }
  var maxZoom: Double {
    return cameraDevice.maxZoom
  }
  var zoomLensSwitchFactors: [Double] {
    return cameraDevice.zoomLensSwitchFactors
  }
  var supportsDistortionCorrection: Bool {
    return cameraDevice.supportsDistortionCorrection
  }

  func getSupportedResolutions(outputStreamType: OutputStreamType) throws -> [Size] {
    return cameraDevice.supportedResolutions(for: outputStreamType.toVisionCamera()).map { Size($0) }
  }

  func supportsOutput(output: any HybridCameraOutputSpec) throws -> Bool {
    guard let output = output as? any NativeCameraOutputProvider else {
      return false
    }
    return cameraDevice.supports(output.cameraOutput)
  }

  func supportsFPS(fps: Double) throws -> Bool {
    return cameraDevice.supports(frameRate: fps)
  }

  func supportsVideoStabilizationMode(videoStabilizationMode: TargetStabilizationMode) throws -> Bool {
    return cameraDevice.supportsVideoStabilizationMode(
      videoStabilizationMode: videoStabilizationMode.toVisionCamera())
  }

  func supportsPreviewStabilizationMode(previewStabilizationMode: TargetStabilizationMode) throws -> Bool {
    return cameraDevice.supportsPreviewStabilizationMode(
      previewStabilizationMode: previewStabilizationMode.toVisionCamera())
  }

  func isSessionConfigSupported(config: any HybridCameraSessionConfigSpec) throws -> Bool {
    guard let config = config as? any NativeCameraSessionConfig else {
      return false
    }
    return cameraDevice.supports(config.sessionConfig)
  }
}
