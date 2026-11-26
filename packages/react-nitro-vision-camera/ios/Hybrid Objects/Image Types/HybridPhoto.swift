internal import AVFoundation
internal import CoreMedia
internal import CoreVideo
internal import Foundation
internal import NitroModules
internal import ReactNitroRenderer
internal import UIKit
internal import VisionCamera

final class HybridPhoto: HybridPhotoSpec, NativePhoto {
  let photo: VisionCamera::Photo
  private var bufferLock: PixelBufferLock?

  init(photo: VisionCamera::Photo) throws {
    self.photo = photo
    try super.init()
  }

  func dispose() {
    bufferLock?.unlock()
    bufferLock = nil
  }

  var memorySize: Int {
    var estimate = photo.width * photo.height * 3
    if let pixelBuffer = photo.pixelBuffer {
      estimate += CVPixelBufferGetDataSize(pixelBuffer)
    }
    if let depth = photo.depth {
      estimate += depth.byteCount
    }
    return estimate
  }

  var timestamp: Double {
    return photo.timestamp.seconds
  }
  var isMirrored: Bool {
    return photo.isMirrored
  }
  var orientation: CameraOrientation {
    return CameraOrientation(photo.orientation)
  }

  var isRawPhoto: Bool {
    return photo.isRaw
  }

  var width: Double {
    return Double(photo.width)
  }
  var height: Double {
    return Double(photo.height)
  }

  var containerFormat: PhotoContainerFormat {
    return PhotoContainerFormat(photo.containerFormat)
  }

  var depth: (any HybridDepthSpec)? {
    return photo.depth.map { HybridDepth(depth: $0) }
  }

  var calibrationData: (any HybridCameraCalibrationDataSpec)? {
    return photo.calibrationData.map { HybridCameraCalibrationData(calibrationData: $0) }
  }

  var hasPixelBuffer: Bool {
    return photo.pixelBuffer != nil
  }

  func getPixelBuffer() throws -> ArrayBuffer {
    guard let pixelBuffer = photo.pixelBuffer else {
      throw RuntimeError(
        "This Photo does not contain a pixel buffer! "
          + "Check `photo.hasPixelBuffer` before calling `photo.getPixelBuffer()`")
    }
    if bufferLock == nil {
      bufferLock = try PixelBufferLock(pixelBuffer)
    }
    return try ArrayBuffer.fromPixelBuffer(pixelBuffer)
  }

  func getFileData() throws -> ArrayBuffer {
    guard let data = photo.photo.fileDataRepresentation() else {
      throw RuntimeError("Failed to get photo's file data!")
    }
    return try ArrayBuffer.copy(data: data)
  }

  func getFileDataAsync() throws -> any Promise<ArrayBuffer> {
    let photo = self.photo
    return .async {
      do {
        return try ArrayBuffer.copy(data: try await photo.encodedData())
      } catch VisionCamera::MediaError.photoDataUnavailable {
        throw RuntimeError("Failed to get photo's file data!")
      } catch {
        throw error.toRuntimeError()
      }
    }
  }

  func saveToFileAsync(path: String) throws -> any Promise<Void> {
    let photo = self.photo
    return .async {
      try await Self.mappingSaveErrors {
        try await photo.write(to: URL(fileURLWithPath: path), options: [])
      }
    }
  }

  func saveToTemporaryFileAsync() throws -> any Promise<String> {
    let photo = self.photo
    return .async {
      return try await Self.mappingSaveErrors { try await photo.writeToTemporaryFile().path }
    }
  }

  func toImage() throws -> any HybridImageSpec {
    guard let cgImage = photo.photo.cgImageRepresentation() else {
      throw Self.imageUnavailableError(isRaw: photo.isRaw)
    }
    let uiImage = UIImage(cgImage: cgImage, scale: 1, orientation: photo.metadata.uiImageOrientation)
    return try HybridImage(uiImage: uiImage)
  }

  func toImageAsync() throws -> any Promise<any HybridImageSpec> {
    let photo = self.photo
    return .async {
      do {
        return try HybridImage(uiImage: try await photo.image())
      } catch VisionCamera::MediaError.photoImageUnavailable(let isRaw) {
        throw Self.imageUnavailableError(isRaw: isRaw)
      } catch {
        throw error.toRuntimeError()
      }
    }
  }

  private static func imageUnavailableError(isRaw: Bool) -> RuntimeError {
    if isRaw {
      return RuntimeError("Failed to get Image data! Raw Photos cannot be converted to Images.")
    }
    return RuntimeError("Failed to get Image data!")
  }

  private static func mappingSaveErrors<T>(_ body: () async throws -> T) async throws -> T {
    do {
      return try await body()
    } catch VisionCamera::MediaError.photoDataUnavailable {
      throw RuntimeError("Failed to get file data representation of Photo!")
    } catch {
      throw error.toRuntimeError()
    }
  }
}
