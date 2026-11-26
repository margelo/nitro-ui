internal import CoreVideo
internal import NitroModules

/// Keeps a pixel buffer locked for reading so ArrayBuffers can point into its memory without a copy.
/// Everything that hands out such ArrayBuffers shares one lock, and the buffer is unlocked
/// when the owner disposes it or when the last holder is released.
final class PixelBufferLock {
  private let pixelBuffer: CVPixelBuffer
  private var isLocked: Bool

  init(_ pixelBuffer: CVPixelBuffer) throws {
    let result = CVPixelBufferLockBaseAddress(pixelBuffer, .readOnly)
    guard result == kCVReturnSuccess else {
      throw RuntimeError("Failed to lock PixelBuffer \(pixelBuffer)!")
    }
    self.pixelBuffer = pixelBuffer
    self.isLocked = true
  }

  deinit {
    unlock()
  }

  func unlock() {
    guard isLocked else {
      return
    }
    CVPixelBufferUnlockBaseAddress(pixelBuffer, .readOnly)
    isLocked = false
  }
}
