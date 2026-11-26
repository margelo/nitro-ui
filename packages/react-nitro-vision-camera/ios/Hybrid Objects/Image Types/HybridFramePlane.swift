internal import CoreVideo
internal import NitroModules
internal import VisionCamera

final class HybridFramePlane: HybridFramePlaneSpec {
  private var plane: VisionCamera::FramePlane?
  private var bufferLock: PixelBufferLock?

  init(plane: VisionCamera::FramePlane, bufferLock: PixelBufferLock) throws {
    self.plane = plane
    self.bufferLock = bufferLock
    try super.init()
  }

  var memorySize: Int {
    return plane?.byteCount ?? 0
  }

  var width: Double {
    return Double(plane?.width ?? 0)
  }

  var height: Double {
    return Double(plane?.height ?? 0)
  }

  var bytesPerRow: Double {
    return Double(plane?.bytesPerRow ?? 0)
  }

  var isValid: Bool {
    return plane != nil
  }

  func dispose() {
    plane = nil
    bufferLock = nil
  }

  func getPixelBuffer() throws -> ArrayBuffer {
    guard let plane else {
      throw RuntimeError("This FramePlane has already been disposed!")
    }
    return try ArrayBuffer.fromPixelBuffer(plane.pixelBuffer, planeIndex: plane.index)
  }
}
