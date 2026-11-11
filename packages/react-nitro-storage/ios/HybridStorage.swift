internal import CryptoKit
internal import Foundation
internal import MMKV
internal import NitroModules

final class HybridStorage: HybridStorageSpec {
  private static let initialized = MMKV.initialize(rootDir: nil)

  static func open(id: String) throws -> any HybridKeyValueStoreSpec {
    _ = initialized
    let bytes = Data(id.utf8)
    let digest = SHA256.hash(data: bytes)
    let parts = digest.map { String(format: "%02x", $0) }
    let identifier = "react-nitro-storage-\(parts.joined())"
    guard let store = MMKV(mmapID: identifier) else {
      throw RuntimeError("Could not open key-value store.")
    }
    return try HybridKeyValueStore(store: store)
  }
}
