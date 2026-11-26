internal import CoreMedia
internal import CoreVideo
internal import NitroModules
internal import VisionCamera

final class HybridFrame: HybridFrameSpec, NativeFrame {
  private(set) var frame: VisionCamera::Frame?
  private let metadata: VisionCamera::MediaSampleMetadata
  private var bufferLock: PixelBufferLock?
  private var planesCached: [HybridFramePlane]?

  private var pixelBuffer: CVPixelBuffer? {
    return frame?.pixelBuffer
  }

  init(frame: VisionCamera::Frame) throws {
    self.frame = frame
    self.metadata = frame.metadata
    try super.init()
  }

  var memorySize: Int {
    return frame?.byteCount ?? 0
  }

  var timestamp: Double {
    return metadata.timestamp.seconds
  }
  var isMirrored: Bool {
    return metadata.isMirrored
  }
  var orientation: CameraOrientation {
    return CameraOrientation(metadata.orientation)
  }

  var width: Double {
    return Double(frame?.width ?? 0)
  }

  var height: Double {
    return Double(frame?.height ?? 0)
  }

  var bytesPerRow: Double {
    return Double(frame?.bytesPerRow ?? 0)
  }

  var isValid: Bool {
    return frame?.isValid ?? false
  }

  var isPlanar: Bool {
    return frame?.isPlanar ?? false
  }

  var hasPixelBuffer: Bool {
    return pixelBuffer != nil
  }

  var hasNativeBuffer: Bool {
    return pixelBuffer != nil
  }

  var pixelFormat: PixelFormat {
    guard let pixelFormat = frame?.pixelFormat else {
      return .unknown
    }
    return PixelFormat(pixelFormat)
  }

  lazy var cameraIntrinsicMatrix: [Double]? = frame?.intrinsicMatrix?.toDoubleArray()

  func dispose() {
    bufferLock?.unlock()
    bufferLock = nil
    try? frame?.sampleBuffer.invalidate()
    frame = nil
    planesCached?.forEach { $0.dispose() }
  }

  func getPlanes() throws -> [any HybridFramePlaneSpec] {
    let frame = try validFrame()
    let pixelBuffer = try validPixelBuffer()
    if let planesCached {
      return planesCached
    }
    let bufferLock = try lockedBuffer(pixelBuffer)
    let planes = try withRuntimeErrors {
      try frame.planes.map { try HybridFramePlane(plane: $0, bufferLock: bufferLock) }
    }
    planesCached = planes
    return planes
  }

  func getPixelBuffer() throws -> ArrayBuffer {
    let pixelBuffer = try validPixelBuffer()
    _ = try lockedBuffer(pixelBuffer)
    return try ArrayBuffer.fromPixelBuffer(pixelBuffer)
  }

  func getNativeBuffer() throws -> NativeBuffer {
    guard let pixelBuffer else {
      throw RuntimeError("This Frame does not contain a Pixel Buffer!")
    }
    return pixelBuffer.asNativeBuffer()
  }

  func convertCameraPointToFramePoint(cameraPoint: Point) throws -> Point {
    let frame = try validFrame()
    return try withRuntimeErrors { Point(try frame.point(fromCameraPoint: cameraPoint.toCGPoint())) }
  }

  func convertFramePointToCameraPoint(framePoint: Point) throws -> Point {
    let frame = try validFrame()
    return try withRuntimeErrors { Point(try frame.cameraPoint(from: framePoint.toCGPoint())) }
  }

  private func validFrame() throws -> VisionCamera::Frame {
    guard let frame, frame.isValid else {
      throw RuntimeError("This Frame has already been disposed!")
    }
    return frame
  }

  private func validPixelBuffer() throws -> CVPixelBuffer {
    guard let pixelBuffer = try validFrame().pixelBuffer else {
      throw RuntimeError("This Frame does not contain a Pixel Buffer!")
    }
    return pixelBuffer
  }

  private func lockedBuffer(_ pixelBuffer: CVPixelBuffer) throws -> PixelBufferLock {
    if let bufferLock {
      return bufferLock
    }
    let bufferLock = try PixelBufferLock(pixelBuffer)
    self.bufferLock = bufferLock
    return bufferLock
  }
}

extension HybridFrameSpec_protocol {
  func toVisionCamera() throws -> VisionCamera::Frame {
    guard let nativeFrame = self as? any NativeFrame else {
      throw RuntimeError("The given `Frame` is not of type `NativeFrame`!")
    }
    guard let frame = nativeFrame.frame else {
      throw RuntimeError("The given `Frame` has already been disposed!")
    }
    return frame
  }
}
