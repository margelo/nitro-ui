internal import AVFoundation
internal import CoreMedia
internal import CoreVideo
internal import NitroModules
internal import VisionCamera

final class HybridDepth: HybridDepthSpec, NativeDepth {
  private(set) var depth: VisionCamera::Depth?
  private let metadata: VisionCamera::MediaSampleMetadata
  private var bufferLock: PixelBufferLock?

  // `Photo.depth` creates this from a property getter that cannot throw.
  init(depth: VisionCamera::Depth) {
    self.depth = depth
    self.metadata = depth.metadata
    try! super.init()
  }

  func dispose() {
    bufferLock?.unlock()
    bufferLock = nil
    depth = nil
  }

  var memorySize: Int {
    return depth?.byteCount ?? 0
  }

  var isValid: Bool {
    return depth != nil
  }

  var width: Double {
    return Double(depth?.width ?? 0)
  }

  var height: Double {
    return Double(depth?.height ?? 0)
  }

  var bytesPerRow: Double {
    return Double(depth?.bytesPerRow ?? 0)
  }

  var timestamp: Double {
    return metadata.timestamp.seconds
  }
  var orientation: CameraOrientation {
    return CameraOrientation(metadata.orientation)
  }
  var isMirrored: Bool {
    return metadata.isMirrored
  }

  var pixelFormat: DepthPixelFormat {
    guard let depth else {
      return .unknown
    }
    return DepthPixelFormat(depth.pixelFormat)
  }

  var isDepthDataFiltered: Bool {
    return depth?.isFiltered ?? false
  }

  var depthDataAccuracy: DepthDataAccuracy {
    guard let depth else {
      return .unknown
    }
    return DepthDataAccuracy(depth.accuracy)
  }

  var depthDataQuality: DepthDataQuality {
    guard let depth else {
      return .unknown
    }
    return DepthDataQuality(depth.quality)
  }

  var availableDepthPixelFormats: [DepthPixelFormat] {
    guard let depth else {
      return []
    }
    return depth.availablePixelFormats.map { DepthPixelFormat($0) }
  }

  var cameraCalibrationData: (any HybridCameraCalibrationDataSpec)? {
    return depth?.calibrationData.map { HybridCameraCalibrationData(calibrationData: $0) }
  }

  func getDepthData() throws -> ArrayBuffer {
    guard let depth else {
      throw RuntimeError("Cannot get an already disposed Depth Frame's data!")
    }
    if bufferLock == nil {
      bufferLock = try PixelBufferLock(depth.pixelBuffer)
    }
    return try ArrayBuffer.fromPixelBuffer(depth.pixelBuffer)
  }

  func getNativeBuffer() throws -> NativeBuffer {
    guard let depth else {
      throw RuntimeError("This Depth has already been disposed!")
    }
    return depth.pixelBuffer.asNativeBuffer()
  }

  func rotate(orientation: CameraOrientation, isMirrored: Bool) throws -> any HybridDepthSpec {
    let depth = try validDepth("Tried to rotate an already disposed Depth!")
    let rotated = depth.depthData.applyingExifOrientation(orientation.toCGOrientation(isMirrored: isMirrored))
    return HybridDepth(depth: VisionCamera::Depth(depthData: rotated, metadata: depth.metadata))
  }

  func rotateAsync(orientation: CameraOrientation, isMirrored: Bool) throws -> any Promise<any HybridDepthSpec> {
    let depth = self.depth
    return .async {
      guard let depth else {
        throw RuntimeError("Tried to rotate an already disposed Depth!")
      }
      return try await Self.rotate(depth, orientation: orientation, isMirrored: isMirrored)
    }
  }

  func convert(pixelFormat: DepthPixelFormat) throws -> any HybridDepthSpec {
    let depth = try validDepth("Tried to convert an already disposed Depth!")
    let nativeFormat = try pixelFormat.toCVPixelFormatType()
    guard depth.depthData.availableDepthDataTypes.contains(nativeFormat) else {
      throw VisionCamera::MediaError.unsupportedDepthPixelFormat(try pixelFormat.toVisionCamera()).toRuntimeError()
    }
    let converted = depth.depthData.converting(toDepthDataType: nativeFormat)
    return HybridDepth(depth: VisionCamera::Depth(depthData: converted, metadata: depth.metadata))
  }

  func convertAsync(pixelFormat: DepthPixelFormat) throws -> any Promise<any HybridDepthSpec> {
    let depth = self.depth
    return .async {
      guard let depth else {
        throw RuntimeError("Tried to convert an already disposed Depth!")
      }
      return try await Self.convert(depth, pixelFormat: pixelFormat)
    }
  }

  func convertCameraPointToDepthPoint(cameraPoint: Point) throws -> Point {
    let depth = try validDepth("This Depth has already been disposed!")
    return Point(depth.point(fromCameraPoint: cameraPoint.toCGPoint()))
  }

  func convertDepthPointToCameraPoint(depthPoint: Point) throws -> Point {
    let depth = try validDepth("This Depth has already been disposed!")
    return Point(depth.cameraPoint(from: depthPoint.toCGPoint()))
  }

  func toFrame() throws -> any HybridFrameSpec {
    let depth = try validDepth("Cannot convert an already disposed Depth to a Frame!")
    return try HybridFrame(frame: try withRuntimeErrors { try depth.makeFrame() })
  }

  func toFrameAsync() throws -> any Promise<any HybridFrameSpec> {
    return .async {
      return try self.toFrame()
    }
  }

  private func validDepth(_ message: String) throws -> VisionCamera::Depth {
    guard let depth else {
      throw RuntimeError(message)
    }
    return depth
  }

  private static func rotate(
    _ depth: VisionCamera::Depth, orientation: CameraOrientation, isMirrored: Bool
  ) async throws -> any HybridDepthSpec {
    return try await withRuntimeErrors {
      let rotated = try await depth.rotated(by: orientation.toVisionCamera(), mirrored: isMirrored)
      return HybridDepth(depth: rotated)
    }
  }

  private static func convert(
    _ depth: VisionCamera::Depth, pixelFormat: DepthPixelFormat
  ) async throws -> any HybridDepthSpec {
    return try await withRuntimeErrors {
      let converted = try await depth.converted(to: try pixelFormat.toVisionCamera())
      return HybridDepth(depth: converted)
    }
  }
}

extension HybridDepthSpec_protocol {
  func toVisionCamera() throws -> VisionCamera::Depth {
    guard let nativeDepth = self as? any NativeDepth else {
      throw RuntimeError("The given `Depth` is not of type `NativeDepth`!")
    }
    guard let depth = nativeDepth.depth else {
      throw RuntimeError("Cannot convert an already disposed Depth to an Image!")
    }
    return depth
  }
}
