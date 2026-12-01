internal import Foundation
internal import NitroModules

final class HybridImageCache: HybridImageCacheSpec {
  static func configure(config: ImageCacheConfig) throws {
    func integer(_ value: Double, minimum: Int) throws -> Int {
      guard let result = Int(exactly: value), result >= minimum else {
        throw RuntimeError("The image cache limit must be an integer of at least \(minimum).")
      }
      return result
    }
    let memory = try config.maxMemoryBytes.map { try integer($0, minimum: 0) }
    let disk = try config.maxDiskBytes.map { try integer($0, minimum: 0) }
    let downloads = try config.maxConcurrentDownloads.map { try integer($0, minimum: 1) }
    if let memory { ImageMemoryCache.shared.limit = memory }
    if let disk { ImageDiskCache.shared.setLimit(Int64(disk)) }
    if let downloads { ImageDownloads.shared.maxConcurrent = downloads }
  }

  static func clearMemory() throws {
    ImageMemoryCache.shared.removeAll()
  }

  static func clearDisk() throws -> any Promise<Void> {
    return .async {
      try await ImageDiskCache.shared.clear()
    }
  }
}
