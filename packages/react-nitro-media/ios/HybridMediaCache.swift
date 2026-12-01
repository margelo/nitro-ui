internal import NitroModules

/// AVPlayer has no shared disk cache for streamed media, so iOS has nothing to report or clear.
final class HybridMediaCache: HybridMediaCacheSpec {
  var size: Double { 0 }

  func clear() throws {}
}
