internal import Foundation
internal import NitroModules
internal import Security

final class HybridSecureStorage: HybridSecureStorageSpec {
  private static let lock = NSLock()

  private static func itemQuery(key: String) throws -> [String: Any] {
    guard key.isEmpty == false else {
      throw RuntimeError("Secure storage keys must be nonempty.")
    }
    return [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "ReactNitro.SecureStorage",
      kSecAttrAccount as String: key,
    ]
  }

  static func getString(key: String) throws -> String? {
    lock.lock()
    defer { lock.unlock() }
    var query = try itemQuery(key: key)
    query[kSecReturnData as String] = true
    query[kSecMatchLimit as String] = kSecMatchLimitOne
    var result: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &result)
    if status == errSecItemNotFound { return nil }
    guard status == errSecSuccess, let data = result as? Data else {
      throw RuntimeError("Keychain read failed (\(status)).")
    }
    guard let value = String(data: data, encoding: .utf8) else {
      throw RuntimeError("Keychain entry is not UTF-8.")
    }
    return value
  }

  static func setString(key: String, value: String) throws {
    lock.lock()
    defer { lock.unlock() }
    let query = try itemQuery(key: key)
    let data = Data(value.utf8)
    var entry = query
    entry[kSecValueData as String] = data
    entry[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
    let status = SecItemAdd(entry as CFDictionary, nil)
    switch status {
    case errSecSuccess:
      return
    case errSecDuplicateItem:
      let attributes: [String: Any] = [kSecValueData as String: data]
      let updated = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
      guard updated == errSecSuccess else {
        throw RuntimeError("Keychain update failed (\(updated)).")
      }
    default:
      throw RuntimeError("Keychain write failed (\(status)).")
    }
  }

  static func remove(key: String) throws {
    lock.lock()
    defer { lock.unlock() }
    let query = try itemQuery(key: key)
    let status = SecItemDelete(query as CFDictionary)
    guard status == errSecSuccess || status == errSecItemNotFound else {
      throw RuntimeError("Keychain removal failed (\(status)).")
    }
  }
}
