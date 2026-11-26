internal import CoreVideo
internal import NitroModules

extension ArrayBuffer {
  /// Wraps a locked, non-planar `CVPixelBuffer` without copying.
  /// The owner of the pixel buffer keeps it locked and alive.
  static func fromPixelBuffer(_ pixelBuffer: CVPixelBuffer) throws -> ArrayBuffer {
    guard let baseAddress = CVPixelBufferGetBaseAddress(pixelBuffer) else {
      throw RuntimeError("Failed to get CVPixelBuffer's base address!")
    }
    let size = CVPixelBufferGetDataSize(pixelBuffer)
    return ArrayBuffer.wrap(dataWithoutCopy: baseAddress, size: size, onDelete: {})
  }

  /// Wraps one plane of a locked, planar `CVPixelBuffer` without copying.
  static func fromPixelBuffer(_ pixelBuffer: CVPixelBuffer, planeIndex: Int) throws -> ArrayBuffer {
    guard CVPixelBufferIsPlanar(pixelBuffer) else {
      throw RuntimeError(
        "Cannot convert plane #\(planeIndex) of a non-planar CVPixelBuffer to an ArrayBuffer! Use the non-planar variant.")
    }
    let planeCount = CVPixelBufferGetPlaneCount(pixelBuffer)
    guard planeIndex >= 0 && planeIndex < planeCount else {
      throw RuntimeError(
        "Cannot convert plane #\(planeIndex) of a CVPixelBuffer with only \(planeCount) planes to an ArrayBuffer - it's out of range!")
    }
    guard let baseAddress = CVPixelBufferGetBaseAddressOfPlane(pixelBuffer, planeIndex) else {
      throw RuntimeError("Failed to get CVPixelBuffer's base address!")
    }
    let size =
      CVPixelBufferGetBytesPerRowOfPlane(pixelBuffer, planeIndex)
      * CVPixelBufferGetHeightOfPlane(pixelBuffer, planeIndex)
    return ArrayBuffer.wrap(dataWithoutCopy: baseAddress, size: size, onDelete: {})
  }
}
