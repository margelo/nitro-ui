internal import CryptoKit
internal import Foundation
internal import UIKit

/// Image files by cache key, named by its SHA-256, in the caches directory (which the system may
/// purge). Past `limit`, the least recently used files go first; a hit marks a file as used.
final class ImageDiskCache: @unchecked Sendable {
  static let shared = ImageDiskCache()

  let directory: URL
  private let queue = DispatchQueue(label: "com.margelo.nitro.renderer.image-disk", qos: .userInitiated)
  private let lock = NSLock()
  private var clears = 0
  /// Read and written on `queue`.
  private var trimScheduled = false
  private var limit: Int64 = 256 * 1024 * 1024

  private init() {
    let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
    directory = caches.appendingPathComponent("nitro-ui-images", isDirectory: true)
    _ = NotificationCenter.default.addObserver(
      forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: nil
    ) { [weak self] _ in
      self?.queue.async { self?.trim() }
    }
    // Launch work comes first.
    queue.asyncAfter(deadline: .now() + 10) { [weak self] in self?.trim() }
  }

  /// Changes with every `clear()`, so a download that started before one doesn't write its file.
  var generation: Int {
    lock.withLock { clears }
  }

  func fileURL(for key: String) -> URL {
    let name = SHA256.hash(data: Data(key.utf8)).map { String(format: "%02x", $0) }.joined()
    return directory.appendingPathComponent(name, isDirectory: false)
  }

  /// `key`'s file, marked as just used, or nil.
  func lookup(_ key: String) async -> URL? {
    await withCheckedContinuation { continuation in
      queue.async {
        let url = self.fileURL(for: key)
        guard FileManager.default.fileExists(atPath: url.path) else {
          continuation.resume(returning: nil)
          return
        }
        try? FileManager.default.setAttributes([.modificationDate: Date()], ofItemAtPath: url.path)
        continuation.resume(returning: url)
      }
    }
  }

  /// Writes `data` as `key`'s file in the background.
  func store(_ data: Data, for key: String, generation: Int) {
    queue.async {
      guard self.generation == generation else { return }
      let manager = FileManager.default
      try? manager.createDirectory(at: self.directory, withIntermediateDirectories: true)
      let url = self.fileURL(for: key)
      try? data.write(to: url, options: .atomic)
      self.scheduleTrim()
    }
  }

  func adopt(_ source: URL, for key: String, generation: Int) throws -> URL {
    try queue.sync {
      guard self.generation == generation else { throw CancellationError() }
      let manager = FileManager.default
      try manager.createDirectory(at: directory, withIntermediateDirectories: true)
      let destination = fileURL(for: key)
      if manager.fileExists(atPath: destination.path) { return destination }
      try manager.moveItem(at: source, to: destination)
      scheduleTrim()
      return destination
    }
  }

  private func scheduleTrim() {
    guard !trimScheduled else { return }
    trimScheduled = true
    queue.asyncAfter(deadline: .now() + 1) {
      self.trimScheduled = false
      self.trim()
    }
  }

  func remove(_ key: String) {
    queue.async {
      try? FileManager.default.removeItem(at: self.fileURL(for: key))
    }
  }

  func setLimit(_ bytes: Int64) {
    queue.async {
      self.limit = max(0, bytes)
      self.trim()
    }
  }

  func clear() async throws {
    try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
      lock.withLock {
        clears += 1
        queue.async {
          do {
            if FileManager.default.fileExists(atPath: self.directory.path) {
              try FileManager.default.removeItem(at: self.directory)
            }
            continuation.resume()
          } catch {
            continuation.resume(throwing: error)
          }
        }
      }
    }
  }

  /// On `queue`.
  private func trim() {
    let keys: Set<URLResourceKey> = [.totalFileAllocatedSizeKey, .contentModificationDateKey, .isRegularFileKey]
    guard let files = try? FileManager.default.contentsOfDirectory(
      at: directory, includingPropertiesForKeys: Array(keys), options: [.skipsHiddenFiles]
    ) else { return }
    var entries: [(url: URL, size: Int64, used: Date)] = []
    var total: Int64 = 0
    for file in files {
      guard let values = try? file.resourceValues(forKeys: keys), values.isRegularFile == true else { continue }
      let size = Int64(values.totalFileAllocatedSize ?? 0)
      entries.append((file, size, values.contentModificationDate ?? .distantPast))
      total += size
    }
    guard total > limit else { return }
    let goal = limit / 10 * 9
    for entry in entries.sorted(by: { $0.used < $1.used }) {
      if total <= goal { break }
      try? FileManager.default.removeItem(at: entry.url)
      total -= entry.size
    }
  }
}
