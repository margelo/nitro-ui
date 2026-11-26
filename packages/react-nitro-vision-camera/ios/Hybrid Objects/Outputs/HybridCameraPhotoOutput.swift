internal import AVFoundation
internal import CoreMedia
internal import NitroModules
internal import VisionCamera

final class HybridCameraPhotoOutput: HybridCameraPhotoOutputSpec, NativeCameraOutputProvider {
  private let output: VisionCamera::PhotoOutput
  private let isRawCapture: Bool

  var cameraOutput: any VisionCamera::CameraOutput {
    return output
  }

  init(options: PhotoOutputOptions) throws {
    self.output = VisionCamera::PhotoOutput(options: try options.toVisionCamera())
    self.isRawCapture = options.containerFormat == .dng
    try super.init()
  }

  var mediaType: MediaType {
    return MediaType(output.mediaType)
  }

  var outputOrientation: CameraOrientation {
    get {
      return CameraOrientation(output.outputOrientation)
    }
    set {
      output.outputOrientation = newValue.toVisionCamera()
    }
  }

  var currentResolution: Size? {
    return output.currentResolution.map { Size($0) }
  }

  // TODO: Return `output.supportsDepthDataDelivery` once `PhotoOutputOptions` can turn on depth data delivery.
  //       VisionCamera only delivers depth when the output was created with `isDepthDataDeliveryEnabled`.
  let supportsDepthDataDelivery: Bool = false

  // TODO: Deliver camera calibration data once VisionCamera's `CapturePhotoSettings` can request it.
  let supportsCameraCalibrationDataDelivery: Bool = false

  func capturePhoto(
    settings: CapturePhotoSettings, callbacks: CapturePhotoCallbacks
  ) throws -> any Promise<any HybridPhotoSpec> {
    let output = self.output
    let isRawCapture = self.isRawCapture
    return .async {
      let photo = try await Self.mappingErrors {
        try await output.capturePhoto(
          settings: try settings.toVisionCamera(for: output.output, isRawCapture: isRawCapture),
          callbacks: callbacks.toVisionCamera())
      }
      return try HybridPhoto(photo: photo)
    }
  }

  func capturePhotoToFile(
    settings: CapturePhotoSettings, callbacks: CapturePhotoCallbacks
  ) throws -> any Promise<PhotoFile> {
    let output = self.output
    let isRawCapture = self.isRawCapture
    return .async {
      let file = try await Self.mappingErrors {
        try await output.capturePhotoToFile(
          settings: try settings.toVisionCamera(for: output.output, isRawCapture: isRawCapture),
          callbacks: callbacks.toVisionCamera())
      }
      return PhotoFile(
        filePath: file.fileURL.path,
        width: Double(file.width),
        height: Double(file.height),
        orientation: CameraOrientation(file.orientation),
        isMirrored: file.isMirrored,
        timestamp: file.timestamp.seconds,
        isRawPhoto: file.isRaw,
        containerFormat: PhotoContainerFormat(file.containerFormat))
    }
  }

  func prepareSettings(settings: [CapturePhotoSettings]) throws -> any Promise<Void> {
    let output = self.output
    let isRawCapture = self.isRawCapture
    return .async {
      try await Self.mappingErrors {
        try await output.prepareSettings(
          try settings.map { try $0.toVisionCamera(for: output.output, isRawCapture: isRawCapture) })
      }
    }
  }

  private static func mappingErrors<T>(_ body: () async throws -> T) async throws -> T {
    do {
      return try await body()
    } catch VisionCamera::CaptureError.outputNotConnected {
      throw RuntimeError("PhotoOutput is not yet connected to the CameraSession!")
    } catch VisionCamera::MediaError.photoDataUnavailable {
      throw RuntimeError("Failed to get file data representation of Photo!")
    } catch {
      throw error.toRuntimeError()
    }
  }
}
