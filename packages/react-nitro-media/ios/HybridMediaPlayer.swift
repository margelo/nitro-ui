internal import AVFoundation
internal import NitroModules

/// A view that can show a ``HybridMediaPlayer``'s picture.
protocol VideoSurface: AnyObject {
  /// Another view took the player, or the player was released. Stop showing it.
  func playerWasTaken()
  /// The app entered or left the background while the player stays active there.
  /// iOS pauses a player shown in a layer while the app is in the background,
  /// so the view stops showing it until the app returns.
  func appBackgroundDidChange(_ isInBackground: Bool)
}

final class HybridMediaPlayer: HybridMediaPlayerSpec {
  let engine = PlaybackEngine()

  /// The one view showing this player. Weak: views own their player, not the other way around.
  private weak var surface: (any VideoSurface)?

  var avPlayer: AVPlayer { engine.player }

  override init() throws {
    try super.init()
    engine.onBackgroundChange = { [weak self] isInBackground in
      self?.surface?.appBackgroundDidChange(isInBackground)
    }
    engine.onRelease = { [weak self] in
      self?.surface?.playerWasTaken()
      self?.surface = nil
    }
  }

  // MARK: Source and control

  var source: MediaSource? { engine.source }

  func replace(source: MediaSource?) throws {
    try engine.replace(source)
  }

  func replaceAsync(source: MediaSource) throws -> any Promise<Void> {
    return try engine.replaceAsync(source)
  }

  var queue: [MediaSource] { engine.queue }

  func setQueue(queue: [MediaSource], startIndex: Double?) throws {
    try engine.setQueue(queue, startIndex: startIndex)
  }

  func skipTo(index: Double) throws {
    try engine.skip(to: index)
  }

  func next() throws {
    try engine.next()
  }

  func previous() throws {
    try engine.previous()
  }

  func play() throws {
    try engine.play()
  }

  func pause() throws {
    try engine.pause()
  }

  func seekTo(seconds: Double, tolerance: Double?) throws {
    try engine.seek(to: seconds, tolerance: tolerance)
  }

  func seekBy(seconds: Double) throws {
    try engine.seek(to: engine.currentTime + seconds, tolerance: nil)
  }

  func replay() throws {
    try engine.replay()
  }

  func release() throws {
    engine.release()
  }

  // MARK: State and time

  var state: PlayerState { engine.state }

  func addOnStateChangedListener(listener: any Callback<(PlayerState, PlayerState), Void>) throws -> ListenerSubscription {
    return engine.stateListeners.add(listener)
  }

  var currentTime: Double { engine.currentTime }
  var bufferedPosition: Double { engine.bufferedPosition }

  func addOnTimeChangedListener(listener: any Callback<PlaybackTime, Void>) throws -> ListenerSubscription {
    return engine.timeListeners.add(listener)
  }

  var timeUpdateInterval: Double {
    get { engine.timeUpdateInterval }
    set { engine.timeUpdateInterval = newValue }
  }

  // MARK: Settings

  var playbackRate: Double {
    get { engine.playbackRate }
    set { engine.playbackRate = newValue }
  }

  var preservesPitch: Bool {
    get { engine.preservesPitch }
    set { engine.preservesPitch = newValue }
  }

  var volume: Double {
    get { engine.volume }
    set { engine.volume = newValue }
  }

  var muted: Bool {
    get { engine.muted }
    set { engine.muted = newValue }
  }

  var loop: Bool {
    get { engine.loop }
    set { engine.loop = newValue }
  }

  // MARK: Tracks

  func selectAudioTrack(id: String?) throws {
    try engine.tracks.selectAudio(id)
  }

  func selectSubtitleTrack(id: String?) throws {
    try engine.tracks.selectSubtitle(id)
  }

  var preferredMaxBitrate: Double {
    get { engine.preferredMaxBitrate }
    set { engine.preferredMaxBitrate = newValue }
  }

  var preferredMaxResolution: VideoSize {
    get { engine.preferredMaxResolution }
    set { engine.preferredMaxResolution = newValue }
  }

  var allowsExternalPlayback: Bool {
    get { engine.player.allowsExternalPlayback }
    set { engine.player.allowsExternalPlayback = newValue }
  }

  // MARK: Background

  var staysActiveInBackground: Bool {
    get { engine.staysActiveInBackground }
    set { engine.staysActiveInBackground = newValue }
  }

  var showNowPlayingNotification: Bool {
    get { engine.showNowPlayingNotification }
    set { engine.showNowPlayingNotification = newValue }
  }

  var audioMixingMode: AudioMixingMode {
    get { engine.audioMixingMode }
    set { engine.audioMixingMode = newValue }
  }

  // MARK: Views

  /// Moves the picture to `view`. The previous view stops showing it.
  func attach(to view: any VideoSurface) -> Bool {
    guard !engine.isReleased else { return false }
    if surface !== view {
      surface?.playerWasTaken()
      surface = view
    }
    return true
  }

  func isShowing(in view: any VideoSurface) -> Bool {
    surface === view
  }

  func detach(from view: any VideoSurface) {
    if surface === view {
      surface = nil
    }
  }
}
