internal import MMKV
internal import NitroModules
internal import ObjectiveC

final class HybridMMKV: HybridMMKVSpec {
  let id: String
  private let store: MMKV

  init(id: String, store: MMKV) throws {
    self.id = id
    self.store = store
    try super.init()
  }

  var length: Double {
    let count = store.count()
    return Double(count)
  }

  var byteSize: Double {
    let size = store.actualSize()
    return Double(size)
  }

  func set(key: String, value: Variant_Bool_ArrayBuffer_String_Double) throws {
    guard key.isEmpty == false else {
      throw RuntimeError("MMKV key must be a nonempty string.")
    }

    let saved: Bool
    switch value {
    case .first(let boolean):
      saved = store.set(boolean, forKey: key)
    case .second(let buffer):
      let data = buffer.toData(copyIfNeeded: false)
      saved = store.set(data, forKey: key)
    case .third(let string):
      saved = store.set(string, forKey: key)
    case .fourth(let number):
      saved = store.set(number, forKey: key)
    }

    guard saved else {
      throw RuntimeError("Could not write to MMKV.")
    }
  }

  func getString(key: String) -> String? {
    return store.string(forKey: key)
  }

  func getNumber(key: String) -> Double? {
    var hasValue = ObjCBool(false)
    let number = store.double(forKey: key, defaultValue: 0, hasValue: &hasValue)
    return hasValue.boolValue ? number : nil
  }

  func getBoolean(key: String) -> Bool? {
    var hasValue = ObjCBool(false)
    let boolean = store.bool(forKey: key, defaultValue: false, hasValue: &hasValue)
    return hasValue.boolValue ? boolean : nil
  }

  func getBuffer(key: String) throws -> ArrayBuffer? {
    guard let data = store.data(forKey: key) else { return nil }
    return try ArrayBuffer.copy(data: data)
  }

  func contains(key: String) -> Bool {
    return store.contains(key: key)
  }

  func remove(key: String) throws -> Bool {
    guard store.contains(key: key) else { return false }
    store.removeValue(forKey: key)
    if store.contains(key: key) {
      throw RuntimeError("Could not remove value from MMKV.")
    }
    return true
  }

  func getAllKeys() throws -> [String] {
    guard let keys = store.allKeys() as? [String] else {
      throw RuntimeError("MMKV returned a non-string key.")
    }
    return keys
  }

  func clearAll() {
    store.clearAll()
  }

  func trim() {
    store.trim()
    store.clearMemoryCache()
  }
}
