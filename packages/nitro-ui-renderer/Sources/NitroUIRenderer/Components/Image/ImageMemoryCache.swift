internal import UIKit

/// What a shared decode is for: the loader's cache key, the pixel size and display traits it
/// was decoded at, and whether it was prepared for display.
struct ImageMemoryKey: Hashable {
  let cacheKey: String
  let target: ImageDecodeTarget?
  let traits: ImageDecodeTraits
  let prepared: Bool
}

/// Decoded images shared by every loader with the same cache key. The least recently used go
/// first once the decoded pixels pass `limit`. Main thread only, like the loaders and views.
final class ImageMemoryCache {
  static let shared = ImageMemoryCache()

  private struct Entry {
    let image: any HybridImageSpec
    let cost: Int
    var used: UInt64
  }

  private var entries: [ImageMemoryKey: Entry] = [:]
  private var clock: UInt64 = 0
  private var total = 0
  var limit = 100 * 1024 * 1024 {
    didSet { trim() }
  }

  private init() {
    _ = NotificationCenter.default.addObserver(
      forName: UIApplication.didReceiveMemoryWarningNotification, object: nil, queue: .main
    ) { [weak self] _ in
      self?.removeAll()
    }
  }

  func image(for key: ImageMemoryKey) -> (any HybridImageSpec)? {
    guard var entry = entries[key] else { return nil }
    clock += 1
    entry.used = clock
    entries[key] = entry
    return entry.image
  }

  func insert(_ image: any HybridImageSpec, for key: ImageMemoryKey) {
    let cost = image.uiImage.memorySize
    // One image larger than a quarter of the cache would push out everything else.
    guard cost <= limit / 4 else { return }
    if let previous = entries[key] { total -= previous.cost }
    clock += 1
    entries[key] = Entry(image: image, cost: cost, used: clock)
    total += cost
    trim()
  }

  private(set) var generation = 0

  func removeAll() {
    generation += 1
    entries.removeAll()
    total = 0
  }

  private func trim() {
    guard total > limit else { return }
    // Trim a little below the limit, so the next inserts don't sort again at once.
    let goal = limit / 10 * 9
    for (key, entry) in entries.sorted(by: { $0.value.used < $1.value.used }) {
      if total <= goal { break }
      entries[key] = nil
      total -= entry.cost
    }
  }
}
