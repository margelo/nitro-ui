internal import CryptoKit
internal import Foundation
internal import NitroModules

/// Keeps each remote's latest bundle in Application Support: one directory per remote, one file per entry URL.
final class HybridRemoteCache: HybridRemoteCacheSpec {
  /// Runs reads and writes one at a time, so a read never sees a bundle while another write replaces it.
  private static let queue = DispatchQueue(label: "com.margelo.nitro.federation.RemoteCache")

  func read(name: String, entry: String) throws -> any Promise<ArrayBuffer?> {
    let file = try Self.file(name: name, entry: entry)

    return .parallel(Self.queue) {
      guard FileManager.default.fileExists(atPath: file.path) else {
        return nil
      }

      let data = try Data(contentsOf: file)

      return try ArrayBuffer.copy(data: data)
    }
  }

  func write(name: String, entry: String, bundle: ArrayBuffer) throws -> any Promise<Void> {
    let file = try Self.file(name: name, entry: entry)

    // JavaScript owns the buffer, so copy its bytes before leaving the JS thread.
    let data = bundle.toData(copyIfNeeded: true)

    return .parallel(Self.queue) {
      let remote = file.deletingLastPathComponent()
      try Self.createRoot()
      try FileManager.default.createDirectory(at: remote, withIntermediateDirectories: true)
      try data.write(to: file, options: .atomic)

      // A remote keeps one bundle: the one from its current entry URL.
      let files = try FileManager.default.contentsOfDirectory(at: remote, includingPropertiesForKeys: nil)
      for other in files where other.lastPathComponent != file.lastPathComponent {
        try? FileManager.default.removeItem(at: other)
      }
    }
  }

  func remove(name: String) throws -> any Promise<Void> {
    let remote = try Self.root().appendingPathComponent(Self.key(name), isDirectory: true)

    return .parallel(Self.queue) {
      try Self.removeIfPresent(remote)
    }
  }

  func clear() throws -> any Promise<Void> {
    let root = try Self.root()

    return .parallel(Self.queue) {
      try Self.removeIfPresent(root)
    }
  }

  private static func root() throws -> URL {
    let support = try FileManager.default.url(
      for: .applicationSupportDirectory,
      in: .userDomainMask,
      appropriateFor: nil,
      create: true
    )

    return support.appendingPathComponent("NitroUIMF/Remotes", isDirectory: true)
  }

  /// Creates the cache directory, which backups skip because hosts can download remotes again.
  private static func createRoot() throws {
    var root = try root()
    guard !FileManager.default.fileExists(atPath: root.path) else {
      return
    }

    try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)

    var values = URLResourceValues()
    values.isExcludedFromBackup = true
    try root.setResourceValues(values)
  }

  private static func file(name: String, entry: String) throws -> URL {
    return try root()
      .appendingPathComponent(key(name), isDirectory: true)
      .appendingPathComponent(key(entry), isDirectory: false)
  }

  /// Names a file after a remote name or URL, which can hold characters that file names can't.
  private static func key(_ value: String) -> String {
    let digest = SHA256.hash(data: Data(value.utf8))

    return digest.map { String(format: "%02x", $0) }.joined()
  }

  private static func removeIfPresent(_ url: URL) throws {
    guard FileManager.default.fileExists(atPath: url.path) else {
      return
    }

    try FileManager.default.removeItem(at: url)
  }
}
