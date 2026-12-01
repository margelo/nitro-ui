internal import Foundation
internal import MediaPlayer
internal import UIKit

/// Publishes one player to the lock screen, Control Center and connected
/// accessories, and routes their remote commands back to it. Used only on the main thread.
final class NowPlayingCenter {
  static let shared = NowPlayingCenter()

  private static let skipInterval = 15.0

  private weak var owner: PlaybackEngine?
  private var targets: [(MPRemoteCommand, Any)] = []
  private var artworkUri: String?
  private var artwork: MPMediaItemArtwork?
  private var artworkTask: URLSessionDataTask?

  private init() {}

  /// Makes `engine` the player shown in the system media controls.
  func claim(_ engine: PlaybackEngine) {
    if owner !== engine {
      owner = engine
      if targets.isEmpty {
        addCommandTargets()
      }
    }
    refresh(engine)
  }

  /// Clears the system media controls if `engine` owns them.
  func resign(_ engine: PlaybackEngine) {
    guard owner === engine else { return }
    owner = nil
    removeCommandTargets()
    artworkTask?.cancel()
    artworkTask = nil
    artworkUri = nil
    artwork = nil
    MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
  }

  /// Publishes the current state of `engine` if it owns the system media controls.
  func refresh(_ engine: PlaybackEngine) {
    guard owner === engine else { return }
    let metadata = engine.source?.metadata
    loadArtwork(metadata?.artworkUri)

    var info: [String: Any] = [
      MPNowPlayingInfoPropertyElapsedPlaybackTime: engine.currentTime,
      MPNowPlayingInfoPropertyPlaybackRate: engine.isAdvancing ? engine.playbackRate : 0,
      MPNowPlayingInfoPropertyDefaultPlaybackRate: engine.playbackRate,
      MPNowPlayingInfoPropertyIsLiveStream: engine.isLive,
      MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
    ]
    if !engine.isLive, engine.duration > 0 {
      info[MPMediaItemPropertyPlaybackDuration] = engine.duration
    }
    if let title = metadata?.title {
      info[MPMediaItemPropertyTitle] = title
    }
    if let artist = metadata?.artist {
      info[MPMediaItemPropertyArtist] = artist
    }
    if let albumTitle = metadata?.albumTitle {
      info[MPMediaItemPropertyAlbumTitle] = albumTitle
    }
    if let artwork {
      info[MPMediaItemPropertyArtwork] = artwork
    }
    MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    updateCommandAvailability(engine)
  }

  private func loadArtwork(_ uri: String?) {
    guard uri != artworkUri else { return }
    artworkUri = uri
    artwork = nil
    artworkTask?.cancel()
    artworkTask = nil
    guard let uri, let url = URL(string: uri) else { return }
    let task = URLSession.shared.dataTask(with: url) { [weak self] data, _, _ in
      guard let data, let image = UIImage(data: data) else { return }
      DispatchQueue.main.async {
        guard let self, self.artworkUri == uri, let owner = self.owner else { return }
        self.artwork = MPMediaItemArtwork(boundsSize: image.size) { _ in image }
        self.refresh(owner)
      }
    }
    artworkTask = task
    task.resume()
  }

  // MARK: Remote commands

  private func addCommandTargets() {
    let center = MPRemoteCommandCenter.shared()
    center.skipForwardCommand.preferredIntervals = [NSNumber(value: Self.skipInterval)]
    center.skipBackwardCommand.preferredIntervals = [NSNumber(value: Self.skipInterval)]
    addTarget(center.playCommand) { engine, _ in try engine.play() }
    addTarget(center.pauseCommand) { engine, _ in try engine.pause() }
    addTarget(center.togglePlayPauseCommand) { engine, _ in
      if engine.wantsToPlay {
        try engine.pause()
      } else {
        try engine.play()
      }
    }
    addTarget(center.changePlaybackPositionCommand) { engine, event in
      guard let event = event as? MPChangePlaybackPositionCommandEvent else { return }
      try engine.seek(to: event.positionTime, tolerance: nil)
    }
    addTarget(center.skipForwardCommand) { engine, _ in
      try engine.seek(to: engine.currentTime + Self.skipInterval, tolerance: nil)
    }
    addTarget(center.skipBackwardCommand) { engine, _ in
      try engine.seek(to: engine.currentTime - Self.skipInterval, tolerance: nil)
    }
    addTarget(center.nextTrackCommand) { engine, _ in try engine.next() }
    addTarget(center.previousTrackCommand) { engine, _ in try engine.previous() }
  }

  private func addTarget(_ command: MPRemoteCommand, _ handle: @escaping (PlaybackEngine, MPRemoteCommandEvent) throws -> Void) {
    let target = command.addTarget { [weak self] event in
      guard let engine = self?.owner, !engine.isReleased else { return .noActionableNowPlayingItem }
      do {
        try handle(engine, event)
        return .success
      } catch {
        return .commandFailed
      }
    }
    targets.append((command, target))
  }

  private func removeCommandTargets() {
    for (command, target) in targets {
      command.removeTarget(target)
    }
    targets = []
  }

  /// A queue of several sources shows next and previous track buttons. Other players show skip buttons.
  private func updateCommandAvailability(_ engine: PlaybackEngine) {
    let center = MPRemoteCommandCenter.shared()
    let hasQueue = engine.queue.count > 1
    center.nextTrackCommand.isEnabled = hasQueue && engine.hasNext
    center.previousTrackCommand.isEnabled = hasQueue
    center.skipForwardCommand.isEnabled = !hasQueue && !engine.isLive
    center.skipBackwardCommand.isEnabled = !hasQueue && !engine.isLive
    center.changePlaybackPositionCommand.isEnabled = !engine.isLive
  }
}
