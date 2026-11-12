internal import MMKV
internal import NitroModules

final class HybridKeyValueStore: HybridKeyValueStoreSpec {
  private let store: MMKV

  init(store: MMKV) throws {
    self.store = store
    try super.init()
  }

  func getString(key: String) throws -> String? {
    try validate(key: key)
    return store.string(forKey: key)
  }

  func setString(key: String, value: String) throws {
    try validate(key: key)
    let saved = store.set(value, forKey: key)
    if saved == false { throw RuntimeError("Could not write to key-value store.") }
  }

  func remove(key: String) throws {
    try validate(key: key)
    store.removeValue(forKey: key)
    if store.contains(key: key) { throw RuntimeError("Could not remove value from key-value store.") }
  }

  private func validate(key: String) throws {
    if key.isEmpty { throw RuntimeError("Storage key must be a nonempty string.") }
  }
}
