internal import CoreVideo
internal import Foundation
internal import NitroModules

/// Holds one retain on a pixel buffer and gives it back exactly once.
private final class RetainedPixelBuffer: @unchecked Sendable {
  private let lock = NSLock()
  private var retained: Unmanaged<CVPixelBuffer>?
  let address: UInt

  init(_ pixelBuffer: CVPixelBuffer) {
    let retained = Unmanaged.passRetained(pixelBuffer)
    self.retained = retained
    self.address = UInt(bitPattern: retained.toOpaque())
  }

  func release() {
    let retained = lock.withLock { () -> Unmanaged<CVPixelBuffer>? in
      defer { self.retained = nil }
      return self.retained
    }
    #if NITRO_DEBUG
      assert(retained != nil, "Tried to release NativeBuffer twice!")
    #endif
    retained?.release()
  }
}

extension CVPixelBuffer {
  /// Returns a +1 retained pointer to this buffer. `release` gives the retain back.
  func asNativeBuffer() -> NativeBuffer {
    let retained = RetainedPixelBuffer(self)
    return NativeBuffer(
      pointer: UInt64(retained.address),
      release: .native {
        retained.release()
      })
  }
}
