internal import AVFoundation
internal import NitroModules
internal import VisionCamera

final class HybridCameraController: HybridCameraControllerSpec, NativeCameraController {
  let cameraController: VisionCamera::CameraController
  let device: any HybridCameraDeviceSpec
  private let observations = ObservationStore()

  init(controller: VisionCamera::CameraController) throws {
    self.cameraController = controller
    self.device = HybridCameraDevice(device: controller.device)
    try super.init()
  }

  var isConnected: Bool {
    return cameraController.isConnected
  }

  var isSuspended: Bool {
    return cameraController.isSuspended
  }

  let isUsedByAnotherApp: Bool = false

  var isLowLightBoostEnabled: Bool {
    return cameraController.captureDevice.automaticallyEnablesLowLightBoostWhenAvailable
  }

  var isSmoothAutoFocusEnabled: Bool {
    return cameraController.isSmoothAutoFocusEnabled
  }

  var isDistortionCorrectionEnabled: Bool {
    return cameraController.isDistortionCorrectionEnabled
  }

  var zoom: Double {
    return cameraController.zoom
  }

  var minZoom: Double {
    return cameraController.minZoom
  }

  var maxZoom: Double {
    return cameraController.maxZoom
  }

  var displayableZoomFactor: Double {
    guard #available(iOS 18.0, *) else {
      return cameraController.zoom
    }
    return cameraController.displayableZoomFactor
  }

  var torchStrength: Double {
    return Double(cameraController.torchLevel)
  }

  var torchMode: TorchMode {
    return TorchMode(mode: cameraController.torchMode)
  }

  var exposureBias: Double {
    return cameraController.exposureBias
  }

  var focusMode: FocusMode {
    return FocusMode(mode: cameraController.focusMode)
  }

  var lensPosition: Double {
    return cameraController.lensPosition
  }

  var exposureMode: ExposureMode {
    return ExposureMode(mode: cameraController.exposureMode)
  }

  var minExposureDuration: Double {
    return cameraController.minExposureDuration
  }

  var maxExposureDuration: Double {
    return cameraController.maxExposureDuration
  }

  var minISO: Double {
    return cameraController.minISO
  }

  var maxISO: Double {
    return cameraController.maxISO
  }

  var exposureDuration: Double {
    return cameraController.exposureDuration
  }

  var iso: Double {
    return cameraController.iso
  }

  var whiteBalanceMode: WhiteBalanceMode {
    return WhiteBalanceMode(mode: cameraController.whiteBalanceMode)
  }

  var whiteBalanceGains: WhiteBalanceGains {
    return WhiteBalanceGains(gains: cameraController.whiteBalanceGains)
  }

  func configure(config: CameraControllerConfiguration) throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      try await Self.mappingErrors { try await controller.configure(config.toVisionCamera()) }
    }
  }

  func focusTo(point: any HybridMeteringPointSpec, options: FocusOptions) throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      guard let point = point as? any NativeMeteringPoint else {
        throw RuntimeError("MeteringPoint is not of type `HybridMeteringPoint`!")
      }
      try await Self.mappingErrors {
        try await controller.focus(at: point.meteringPoint, options: options.toVisionCamera())
      }
    }
  }

  func resetFocus() throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      try await Self.mappingErrors { try await controller.resetFocus() }
    }
  }

  func addSubjectAreaChangedListener(onSubjectAreaChanged: any Callback<(), Void>) throws -> ListenerSubscription {
    return observations.add(
      cameraController.observeSubjectAreaChanges {
        onSubjectAreaChanged.callAndForget()
      })
  }

  func setZoom(zoom: Double) throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      try await Self.mappingErrors { try await controller.setZoom(zoom) }
    }
  }

  func startZoomAnimation(zoom: Double, rate: Double) throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      try await Self.mappingErrors { try await controller.rampZoom(to: zoom, rate: rate) }
    }
  }

  func cancelZoomAnimation() throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      try await Self.mappingErrors { try await controller.cancelZoomRamp() }
    }
  }

  func setTorchMode(mode: TorchMode) throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      do {
        try await controller.setTorchMode(mode.toAVTorchMode())
      } catch VisionCamera::CameraControlError.unsupportedFeature(.torch) {
        throw RuntimeError(
          "Tried setting torch mode to `\(mode.stringValue)`, but the device does not have a `torch`!")
      } catch {
        throw Self.runtimeError(for: error)
      }
    }
  }

  func enableTorchWithStrength(strength: Double) throws -> any Promise<Void> {
    let controller = cameraController
    let device = self.device
    return .async {
      do {
        try await controller.setTorchModeOn(level: Float(strength))
      } catch VisionCamera::CameraControlError.unsupportedFeature(.torch) {
        throw RuntimeError(
          "Cannot enable torch - this CameraDevice does not support setting torch strength! (See `device.supportsTorchStrength`)")
      } catch VisionCamera::CameraControlError.invalidTorchLevel {
        throw RuntimeError(
          "`strength` is not within the device's `minTorchStrength` and `maxTorchStrength` range! (Received: \(strength), `device.minTorchStrength`: \(device.minTorchStrength), `device.maxTorchStrength`: \(device.maxTorchStrength)")
      } catch {
        throw Self.runtimeError(for: error)
      }
    }
  }

  func setExposureBias(exposure: Double) throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      try await Self.mappingErrors { try await controller.setExposureBias(exposure) }
    }
  }

  func setFocusLocked(lensPosition: Double) throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      try await Self.mappingErrors { try await controller.lockFocus(at: lensPosition) }
    }
  }

  func lockCurrentFocus() throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      try await Self.mappingErrors { try await controller.lockCurrentFocus() }
    }
  }

  func setExposureLocked(duration: Double, iso: Double) throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      try await Self.mappingErrors { try await controller.lockExposure(duration: duration, iso: iso) }
    }
  }

  func lockCurrentExposure() throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      try await Self.mappingErrors { try await controller.lockCurrentExposure() }
    }
  }

  func convertWhiteBalanceTemperatureAndTintValues(
    whiteBalanceTemperatureAndTint: WhiteBalanceTemperatureAndTint
  ) throws -> WhiteBalanceGains {
    let values = AVCaptureDevice.WhiteBalanceTemperatureAndTintValues(
      temperature: Float(whiteBalanceTemperatureAndTint.temperature),
      tint: Float(whiteBalanceTemperatureAndTint.tint))
    return WhiteBalanceGains(gains: cameraController.whiteBalanceGains(for: values))
  }

  func setWhiteBalanceLocked(whiteBalanceGains: WhiteBalanceGains) throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      try await Self.mappingErrors {
        try await controller.lockWhiteBalance(gains: whiteBalanceGains.toAVWhiteBalanceGains())
      }
    }
  }

  func lockCurrentWhiteBalance() throws -> any Promise<Void> {
    let controller = cameraController
    return .async {
      try await Self.mappingErrors { try await controller.lockCurrentWhiteBalance() }
    }
  }

  private static func mappingErrors<T>(_ body: () async throws -> T) async throws -> T {
    do {
      return try await body()
    } catch {
      throw runtimeError(for: error)
    }
  }

  private static func runtimeError(for error: any Error) -> any Error {
    guard let controlError = error as? VisionCamera::CameraControlError else {
      return error.toRuntimeError()
    }
    switch controlError {
    case .unsupportedFeature(.lowLightBoost):
      return RuntimeError("This CameraDevice does not support `enableLowLightBoost`!")
    case .unsupportedFeature(.smoothAutoFocus):
      return RuntimeError("This CameraDevice does not support `enableSmoothAutoFocus`!")
    case .unsupportedFeature(.distortionCorrection):
      return RuntimeError("This CameraDevice does not support `enableDistortionCorrection`!")
    case .emptyMeteringModes:
      return RuntimeError("MeteringModes cannot be empty!")
    case .valueOutOfRange(.zoom, let value, let allowed):
      return RuntimeError(
        "`zoom` is not within the device's `minZoom` and `maxZoom` range! (Received: \(value), `device.minZoom`: \(allowed.lowerBound), `device.maxZoom`: \(allowed.upperBound)")
    case .valueOutOfRange(.exposureBias, let value, let allowed):
      return RuntimeError(
        "`exposure` is not within the device's `minExposureBias` and `maxExposureBias` range! (Received: \(value), `device.minExposureBias`: \(allowed.lowerBound), `device.maxExposureBias`: \(allowed.upperBound)")
    case .valueOutOfRange(.lensPosition, let value, _):
      return RuntimeError("`lensPosition` is not within 0.0 to 1.0 range! (Received: \(value))")
    case .valueOutOfRange(.exposureDuration, let value, let allowed):
      return RuntimeError(
        "`duration` is not within the currently selected Format's `minExposureDuration` and `maxExposureDuration` range! (Received: \(value), `activeFormat.minExposureDuration`: \(allowed.lowerBound), `activeFormat.maxExposureDuration`: \(allowed.upperBound)")
    case .valueOutOfRange(.iso, let value, let allowed):
      return RuntimeError(
        "`iso` is not within the currently selected Format's `minISO` and `maxISO` range! (Received: \(value), `activeFormat.minISO`: \(allowed.lowerBound), `activeFormat.maxISO`: \(allowed.upperBound)")
    case .valueOutOfRange(.redGain, let value, let allowed):
      return RuntimeError(
        "`whiteBalanceGains.redGain` is not within the range of `1` to `device.maxWhiteBalanceGain`! (Received: \(value), min: 1.0, `device.maxWhiteBalanceGain`: \(allowed.upperBound)")
    case .valueOutOfRange(.greenGain, let value, let allowed):
      return RuntimeError(
        "`whiteBalanceGains.greenGain` is not within the range of `1` to `device.maxWhiteBalanceGain`! (Received: \(value), min: 1.0, `device.maxWhiteBalanceGain`: \(allowed.upperBound)")
    case .valueOutOfRange(.blueGain, let value, let allowed):
      return RuntimeError(
        "`whiteBalanceGains.blueGain` is not within the range of `1` to `device.maxWhiteBalanceGain`! (Received: \(value), min: 1.0, `device.maxWhiteBalanceGain`: \(allowed.upperBound)")
    default:
      return error.toRuntimeError()
    }
  }
}
