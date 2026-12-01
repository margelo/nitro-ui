internal import NitroModules

final class HybridMediaPreloader: HybridMediaPreloaderSpec {
  private var keys = Set<String>()

  deinit {
    // Preloads belong to the preloader that started them.
    let started = keys
    onMain {
      for key in started {
        PreloadHub.shared.cancel(key: key)
      }
    }
  }

  func preload(source: MediaSource, seconds: Double?) throws {
    let duration = seconds ?? 5
    guard duration.isFinite, duration > 0 else {
      throw RuntimeError("Cannot preload \(duration) seconds. Pass a positive number.")
    }
    try PreloadHub.shared.preload(source, seconds: duration)
    keys.insert(source.preloadKey)
  }

  func cancel(source: MediaSource) throws {
    let key = source.preloadKey
    guard keys.remove(key) != nil else { return }
    PreloadHub.shared.cancel(key: key)
  }

  func cancelAll() throws {
    for key in keys {
      PreloadHub.shared.cancel(key: key)
    }
    keys.removeAll()
  }

  func isPreloaded(source: MediaSource) throws -> Bool {
    let key = source.preloadKey
    return keys.contains(key) && PreloadHub.shared.isPreloaded(key: key)
  }
}
