internal import Foundation
internal import NitroModules
internal import Security

final class HybridSecureRandom: HybridSecureRandomSpec {
  static func fill(buffer: ArrayBuffer, byteOffset: Double, byteLength: Double) throws {
    guard let offset = Int(exactly: byteOffset), let count = Int(exactly: byteLength),
      offset >= 0, count >= 0, count <= buffer.size - offset
    else {
      throw RuntimeError("The byte range does not fit in the buffer.")
    }
    try buffer.withUnsafeMutableBytes { bytes in
      guard count > 0, let start = bytes.baseAddress else { return }
      let status = SecRandomCopyBytes(kSecRandomDefault, count, start + offset)
      guard status == errSecSuccess else {
        throw RuntimeError("The system random number generator failed (OSStatus \(status)).")
      }
    }
  }
}
