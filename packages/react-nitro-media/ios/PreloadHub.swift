internal import AVFoundation
internal import Foundation

extension MediaSource {
  /// Identifies the media a source loads. Sources with the same key share preloaded data.
  var preloadKey: String {
    let headers = (self.headers ?? [:]).sorted { $0.key < $1.key }.map { "\($0.key)=\($0.value)" }
    return ([uri, (contentType ?? .auto).stringValue] + headers).joined(separator: "\n")
  }
}

/// Loads the start of sources before a player needs them. Used only on the main thread.
///
/// Each preload plays an item of the source's `AVURLAsset` in its own muted,
/// paused `AVPlayer`, which loads the playlist or file header and buffers up to
/// the item's `preferredForwardBufferDuration`. A playback engine that loads
/// the same source gets a new item of the warmed asset. AVFoundation does not
/// let an item move to another player, even after it is removed from the first.
final class PreloadHub {
  static let shared = PreloadHub()

  private struct Entry {
    let player: AVPlayer
    let item: AVPlayerItem
    let seconds: Double
  }

  private var entries: [String: Entry] = [:]

  private init() {}

  func preload(_ source: MediaSource, seconds: Double) throws {
    let key = source.preloadKey
    // Protected sources load their keys when a player plays them.
    guard entries[key] == nil, source.drm == nil else { return }
    let item = AVPlayerItem(asset: try PlaybackEngine.makeAsset(for: source))
    item.preferredForwardBufferDuration = seconds
    let player = AVPlayer()
    player.isMuted = true
    player.automaticallyWaitsToMinimizeStalling = true
    player.replaceCurrentItem(with: item)
    entries[key] = Entry(player: player, item: item, seconds: seconds)
  }

  /// Hands a preloaded asset to a playback engine and stops its hidden player.
  func take(_ source: MediaSource) -> AVURLAsset? {
    guard let entry = entries.removeValue(forKey: source.preloadKey) else { return nil }
    entry.player.replaceCurrentItem(with: nil)
    guard entry.item.status != .failed else { return nil }
    return entry.item.asset as? AVURLAsset
  }

  func cancel(key: String) {
    guard let entry = entries.removeValue(forKey: key) else { return }
    entry.player.replaceCurrentItem(with: nil)
  }

  func isPreloaded(key: String) -> Bool {
    guard let entry = entries[key], entry.item.status == .readyToPlay else { return false }
    let duration = entry.item.duration.seconds
    let target = duration.isFinite ? min(entry.seconds, duration) : entry.seconds
    let buffered = entry.item.loadedTimeRanges
      .map { $0.timeRangeValue }
      .filter { $0.start.seconds <= 0.5 }
      .map { $0.end.seconds }
      .max() ?? 0
    return buffered >= target - 0.5
  }
}
