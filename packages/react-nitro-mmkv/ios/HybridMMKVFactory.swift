internal import CryptoKit
internal import Foundation
internal import MMKV
internal import NitroModules

final class HybridMMKVFactory: HybridMMKVFactorySpec {
  private static let initialized = MMKV.initialize(rootDir: nil)

  static func create(id: String) throws -> any HybridMMKVSpec {
    guard id.isEmpty == false else {
      throw RuntimeError("MMKV ID must be a nonempty string.")
    }

    _ = initialized
    let bytes = Data(id.utf8)
    let digest = SHA256.hash(data: bytes)
    let parts = digest.map { String(format: "%02x", $0) }
    let hash = parts.joined()
    let identifier = "react-nitro-storage-\(hash)"
    guard let store = MMKV(mmapID: identifier) else {
      throw RuntimeError("Could not open MMKV.")
    }
    return try HybridMMKV(id: id, store: store)
  }
}
