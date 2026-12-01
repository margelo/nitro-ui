internal import AVFoundation
internal import Foundation
internal import NitroModules

/// Drives one `AVPlayer` for a ``HybridMediaPlayer``. Every member runs on the main thread.
///
/// State lives in plain properties. Changing one calls ``stateDidChange()``, which
/// publishes the new ``state`` once per run loop turn, so related changes arrive together.
final class PlaybackEngine {
  let player = AVPlayer()

  /// The sources this player plays in order. ``replace(_:)`` sets a queue of one.
  private(set) var queue: [MediaSource] = []
  private(set) var currentIndex = -1
  var source: MediaSource? { queue.indices.contains(currentIndex) ? queue[currentIndex] : nil }
  private(set) var status: PlayerStatus = .idle
  private(set) var error: PlayerError?
  private(set) var isBuffering = false
  private(set) var isLive = false
  private(set) var duration = 0.0
  private(set) var videoSize = VideoSize(width: 0, height: 0)
  var isReleased: Bool { status == .released }

  let stateListeners = ListenerSet<(PlayerState, PlayerState)>()
  let timeListeners = ListenerSet<PlaybackTime>()
  let tracks = TrackCatalog()
  private var externalPlaybackObservation: NSKeyValueObservation?

  /// Runs on the main thread after `release()` tears the engine down.
  var onRelease: (() -> Void)?
  /// Runs when the app enters (`true`) or leaves (`false`) the background
  /// while this player stays active there.
  var onBackgroundChange: ((Bool) -> Void)?

  /// Whether the player should play. The player may still be loading or buffering.
  private(set) var wantsToPlay = false
  /// Paused because the app went to the background or audio was interrupted. Resumes afterwards.
  private var resumesLater = false
  private var publishedState: PlayerState
  private var isPublishScheduled = false
  private var pendingStartPosition: Double?
  private var pendingReady: Promise_void?
  private var playerObservations: [NSKeyValueObservation] = []
  private var itemObservations: [NSKeyValueObservation] = []
  private var itemNotifications: [any NSObjectProtocol] = []
  private var timeObserver: Any?
  private var rateObserver: (any NSObjectProtocol)?
  /// Answers key requests while the current source is DRM protected.
  private var keyLoader: FairPlayKeyLoader?

  init() {
    publishedState = PlayerState(
      status: .idle,
      error: nil,
      isPlaying: false,
      isBuffering: false,
      duration: 0,
      isLive: false,
      playbackRate: 1,
      volume: 1,
      muted: false,
      videoSize: VideoSize(width: 0, height: 0),
      currentIndex: -1,
      audioTracks: [],
      selectedAudioTrack: nil,
      subtitleTracks: [],
      selectedSubtitleTrack: nil,
      videoTracks: [],
      isExternalPlaybackActive: false
    )
    player.automaticallyWaitsToMinimizeStalling = true
    playerObservations = [
      player.observe(\.timeControlStatus, options: [.new]) { [weak self] _, _ in
        onMain {
          guard let self else { return }
          self.updateBuffering()
          NowPlayingCenter.shared.refresh(self)
        }
      },
      player.observe(\.currentItem?.presentationSize, options: [.new]) { [weak self] player, _ in
        let size = player.currentItem?.presentationSize ?? .zero
        onMain { self?.updateVideoSize(size) }
      },
    ]
    timeListeners.onActiveChange = { [weak self] _ in self?.updateTimeObserver() }
    tracks.onChange = { [weak self] in self?.stateDidChange() }
    externalPlaybackObservation = player.observe(\.isExternalPlaybackActive, options: [.new]) { [weak self] _, _ in
      onMain { self?.stateDidChange() }
    }
    AudioSessionCoordinator.shared.register(self)
    // The player keeps its rate at the end, so a rate change always comes from a pause or a play.
    player.actionAtItemEnd = .none
    rateObserver = NotificationCenter.default.addObserver(
      forName: AVPlayer.rateDidChangeNotification,
      object: player,
      queue: .main
    ) { [weak self] notification in
      self?.rateDidChange(notification)
    }
  }

  deinit {
    tearDown()
  }

  // MARK: State

  var state: PlayerState {
    PlayerState(
      status: status,
      error: error,
      isPlaying: wantsToPlay,
      isBuffering: isBuffering,
      duration: duration,
      isLive: isLive,
      playbackRate: playbackRate,
      volume: volume,
      muted: muted,
      videoSize: videoSize,
      currentIndex: Double(currentIndex),
      audioTracks: tracks.audio,
      selectedAudioTrack: tracks.selectedAudio,
      subtitleTracks: tracks.subtitles,
      selectedSubtitleTrack: tracks.selectedSubtitle,
      videoTracks: tracks.video,
      isExternalPlaybackActive: player.isExternalPlaybackActive
    )
  }

  /// Publishes the state on the next run loop turn, after every change made in this one.
  func stateDidChange() {
    guard !isPublishScheduled else { return }
    isPublishScheduled = true
    DispatchQueue.main.async { [weak self] in
      self?.publishState()
    }
  }

  private func publishState() {
    isPublishScheduled = false
    let next = state
    guard next != publishedState else { return }
    let previous = publishedState
    publishedState = next
    NowPlayingCenter.shared.refresh(self)
    stateListeners.emit((next, previous))
  }

  private func setWantsToPlay(_ next: Bool) {
    guard next != wantsToPlay else { return }
    wantsToPlay = next
    updateTimeObserver()
    AudioSessionCoordinator.shared.update()
    stateDidChange()
  }

  // MARK: Settings

  var playbackRate = 1.0 {
    didSet {
      guard playbackRate != oldValue else { return }
      let rate = Float(playbackRate)
      player.defaultRate = rate
      if wantsToPlay {
        player.rate = rate
      }
      stateDidChange()
    }
  }

  var preservesPitch = true {
    didSet { player.currentItem?.audioTimePitchAlgorithm = pitchAlgorithm }
  }

  var volume = 1.0 {
    didSet {
      // Assigning inside didSet does not run the observer again.
      volume = min(max(volume, 0), 1)
      guard volume != oldValue else { return }
      player.volume = Float(volume)
      AudioSessionCoordinator.shared.update()
      stateDidChange()
    }
  }

  var muted = false {
    didSet {
      guard muted != oldValue else { return }
      player.isMuted = muted
      AudioSessionCoordinator.shared.update()
      stateDidChange()
    }
  }

  var loop = false

  var staysActiveInBackground = false

  /// Set by the view while its picture in picture window shows this player.
  var isInPictureInPicture = false

  /// Picture in picture keeps a player going in the background, like `staysActiveInBackground`.
  var playsInBackground: Bool { staysActiveInBackground || isInPictureInPicture }

  var showNowPlayingNotification = false {
    didSet {
      if !showNowPlayingNotification {
        NowPlayingCenter.shared.resign(self)
      } else if wantsToPlay {
        NowPlayingCenter.shared.claim(self)
      }
    }
  }

  /// In bits per second. `0` means no cap.
  var preferredMaxBitrate = 0.0 {
    didSet { player.currentItem?.preferredPeakBitRate = max(preferredMaxBitrate, 0) }
  }

  var preferredMaxResolution = VideoSize(width: 0, height: 0) {
    didSet { player.currentItem?.preferredMaximumResolution = maximumResolution }
  }

  private var maximumResolution: CGSize {
    CGSize(width: max(preferredMaxResolution.width, 0), height: max(preferredMaxResolution.height, 0))
  }

  var audioMixingMode = AudioMixingMode.auto {
    didSet { AudioSessionCoordinator.shared.update() }
  }

  /// Whether this player makes sound while it plays.
  var isAudible: Bool { !muted && volume > 0 }

  /// Whether the position is moving right now, unlike `isPlaying` in the state, which stays `true` while buffering.
  var isAdvancing: Bool { player.timeControlStatus == .playing }

  var timeUpdateInterval = 0.25 {
    didSet {
      guard timeUpdateInterval != oldValue else { return }
      removeTimeObserver()
      updateTimeObserver()
    }
  }

  private var pitchAlgorithm: AVAudioTimePitchAlgorithm {
    preservesPitch ? .spectral : .varispeed
  }

  // MARK: Time

  var currentTime: Double {
    let seconds = player.currentTime().seconds
    return seconds.isFinite ? max(seconds, 0) : 0
  }

  var bufferedPosition: Double {
    guard let item = player.currentItem else { return 0 }
    let now = player.currentTime()
    for value in item.loadedTimeRanges {
      let range = value.timeRangeValue
      if range.containsTime(now) || range.start > now {
        let end = range.end.seconds
        return end.isFinite ? end : 0
      }
    }
    return currentTime
  }

  var time: PlaybackTime {
    PlaybackTime(currentTime: currentTime, bufferedPosition: bufferedPosition)
  }

  // MARK: Queue

  func replace(_ source: MediaSource?) throws {
    try setQueue(source.map { [$0] } ?? [], startIndex: nil)
  }

  func setQueue(_ queue: [MediaSource], startIndex: Double?) throws {
    guard try isUsable() else { return }
    let start = queue.isEmpty ? -1 : try checkedIndex(startIndex ?? 0, count: queue.count)
    self.queue = queue
    load(at: start)
  }

  func skip(to index: Double) throws {
    guard try isUsable() else { return }
    load(at: try checkedIndex(index, count: queue.count))
  }

  var hasNext: Bool { currentIndex + 1 < queue.count }

  func next() throws {
    guard try isUsable(), currentIndex + 1 < queue.count else { return }
    load(at: currentIndex + 1)
  }

  /// Seeks to the start when more than 3 seconds have played, like a media remote. Otherwise loads the previous source.
  func previous() throws {
    if currentTime > 3 || currentIndex <= 0 {
      try seek(to: 0, tolerance: nil)
      return
    }
    guard try isUsable() else { return }
    load(at: currentIndex - 1)
  }

  private func load(at index: Int) {
    currentIndex = index
    loadSource(index >= 0 ? queue[index] : nil)
  }

  private func checkedIndex(_ value: Double, count: Int) throws -> Int {
    guard value.rounded() == value, value >= 0, value < Double(count) else {
      throw RuntimeError("Index \(value) is outside the queue of \(count) sources.")
    }
    return Int(value)
  }

  // MARK: Source

  private func loadSource(_ source: MediaSource?) {
    pendingReady?.reject(error: RuntimeError("The source was replaced before it finished loading."))
    pendingReady = nil
    removeItemObservers()
    error = nil
    duration = 0
    isLive = false
    pendingStartPosition = nil
    stateDidChange()
    guard let source else {
      player.replaceCurrentItem(with: nil)
      tracks.load(nil)
      setStatus(.idle)
      return
    }
    let asset: AVURLAsset
    keyLoader = nil
    do {
      asset = try PreloadHub.shared.take(source) ?? Self.makeAsset(for: source)
      if let drm = source.drm {
        keyLoader = try FairPlayKeyLoader(config: drm, asset: asset)
      }
    } catch {
      player.replaceCurrentItem(with: nil)
      fail(PlayerError(code: "invalidSource", message: error.localizedDescription))
      return
    }
    let item = AVPlayerItem(asset: asset)
    item.audioTimePitchAlgorithm = pitchAlgorithm
    item.preferredPeakBitRate = max(preferredMaxBitrate, 0)
    item.preferredMaximumResolution = maximumResolution
    if let startPosition = source.startPosition, startPosition > 0 {
      pendingStartPosition = startPosition
    }
    setStatus(.loading)
    player.replaceCurrentItem(with: item)
    // After replacing, so a preloaded item that is already ready reports it right away.
    observe(item)
    tracks.load(item)
    if wantsToPlay {
      player.rate = Float(playbackRate)
    }
  }

  func replaceAsync(_ source: MediaSource) throws -> Promise_void {
    guard try isUsable() else {
      return Promise_void.rejected(with: RuntimeError("The player was released."))
    }
    try replace(source)
    let promise = Promise_void.pending()
    switch status {
    case .ready, .ended:
      promise.resolve()
    case .error:
      promise.reject(error: RuntimeError(error?.message ?? "The source failed to load."))
    case .idle, .loading, .released:
      pendingReady = promise
    }
    return promise
  }

  static func makeAsset(for source: MediaSource) throws -> AVURLAsset {
    guard let url = URL(string: source.uri), url.scheme != nil else {
      throw RuntimeError("\"\(source.uri)\" is not a valid URL.")
    }
    var options: [String: Any] = [:]
    if let headers = source.headers, !headers.isEmpty {
      // AVFoundation has no public option for request headers. This key is the widely used private one.
      options["AVURLAssetHTTPHeaderFieldsKey"] = headers
    }
    switch source.contentType ?? .auto {
    case .auto, .progressive:
      break
    case .hls:
      if #available(iOS 17.0, *) {
        options[AVURLAssetOverrideMIMETypeKey] = "application/vnd.apple.mpegurl"
      }
    case .dash:
      throw RuntimeError("DASH is not supported on iOS. Use an HLS stream instead.")
    case .smoothstreaming:
      throw RuntimeError("Smooth Streaming is not supported on iOS. Use an HLS stream instead.")
    }
    return AVURLAsset(url: url, options: options)
  }

  private func observe(_ item: AVPlayerItem) {
    itemObservations = [
      item.observe(\.status, options: [.initial, .new]) { [weak self] item, _ in
        onMain { self?.itemStatusDidChange(item) }
      },
      item.observe(\.duration, options: [.initial, .new]) { [weak self] item, _ in
        onMain { self?.updateDuration(of: item) }
      },
    ]
    let center = NotificationCenter.default
    itemNotifications = [
      center.addObserver(forName: AVPlayerItem.didPlayToEndTimeNotification, object: item, queue: .main) { [weak self] _ in
        self?.didPlayToEnd()
      },
      center.addObserver(forName: AVPlayerItem.failedToPlayToEndTimeNotification, object: item, queue: .main) { [weak self] notification in
        let error = notification.userInfo?[AVPlayerItemFailedToPlayToEndTimeErrorKey] as? Error
        self?.fail(PlayerError(error, fallback: "Playback failed before the end."))
      },
    ]
  }

  private func removeItemObservers() {
    for observation in itemObservations {
      observation.invalidate()
    }
    itemObservations = []
    for observer in itemNotifications {
      NotificationCenter.default.removeObserver(observer)
    }
    itemNotifications = []
  }

  private func itemStatusDidChange(_ item: AVPlayerItem) {
    guard item === player.currentItem else { return }
    switch item.status {
    case .readyToPlay:
      guard status == .loading else { return }
      updateDuration(of: item)
      if let startPosition = pendingStartPosition {
        pendingStartPosition = nil
        let time = CMTime(seconds: startPosition, preferredTimescale: 600)
        player.seek(to: time, toleranceBefore: .zero, toleranceAfter: .zero)
      }
      setStatus(.ready)
      pendingReady?.resolve()
      pendingReady = nil
    case .failed:
      fail(PlayerError(item.error, fallback: "The source failed to load."))
    case .unknown:
      break
    @unknown default:
      break
    }
  }

  private func updateDuration(of item: AVPlayerItem) {
    guard item === player.currentItem else { return }
    let time = item.duration
    // An item that is still loading also reports an indefinite duration.
    let live = item.status == .readyToPlay && time.isIndefinite
    let seconds = time.seconds
    let nextDuration = seconds.isFinite ? seconds : 0
    guard live != isLive || nextDuration != duration else { return }
    isLive = live
    duration = nextDuration
    stateDidChange()
  }

  private func updateVideoSize(_ size: CGSize) {
    let next = VideoSize(width: Double(size.width).rounded(), height: Double(size.height).rounded())
    guard next != videoSize else { return }
    videoSize = next
    stateDidChange()
  }

  private func didPlayToEnd() {
    if loop {
      player.seek(to: .zero)
      player.rate = Float(playbackRate)
      return
    }
    if currentIndex + 1 < queue.count {
      load(at: currentIndex + 1)
      return
    }
    setWantsToPlay(false)
    player.pause()
    setStatus(.ended)
  }

  /// AVKit's controls, picture in picture and the system change the rate directly. `isPlaying` follows them.
  private func rateDidChange(_ notification: Notification) {
    guard !isReleased else { return }
    let isRunning = player.rate != 0
    guard isRunning != wantsToPlay else { return }
    let reason = notification.userInfo?[AVPlayer.rateDidChangeReasonKey] as? AVPlayer.RateDidChangeReason
    if !isRunning, reason == .audioSessionInterrupted || reason == .appBackgrounded {
      pauseTemporarily()
      return
    }
    resumesLater = false
    setWantsToPlay(isRunning)
  }

  private func fail(_ playerError: PlayerError) {
    error = playerError
    pendingReady?.reject(error: RuntimeError(playerError.message))
    pendingReady = nil
    player.pause()
    setWantsToPlay(false)
    setStatus(.error)
  }

  private func setStatus(_ next: PlayerStatus) {
    guard next != status else { return }
    status = next
    updateBuffering()
    stateDidChange()
  }

  // MARK: Control

  func play() throws {
    guard try isUsable() else { return }
    #if DEBUG
    try checkBackgroundAudioConfiguration()
    #endif
    resumesLater = false
    setWantsToPlay(true)
    if status == .ended {
      player.seek(to: .zero)
      setStatus(.ready)
    }
    player.rate = Float(playbackRate)
    if showNowPlayingNotification {
      NowPlayingCenter.shared.claim(self)
    }
  }

  func pause() throws {
    guard try isUsable() else { return }
    resumesLater = false
    setWantsToPlay(false)
    player.pause()
  }

  /// Pauses for the app going to the background or an audio interruption, and resumes on ``resume()``.
  func pauseTemporarily() {
    guard wantsToPlay, !isReleased else { return }
    setWantsToPlay(false)
    player.pause()
    resumesLater = true
  }

  /// Resumes after ``pauseTemporarily()``, unless the user played or paused since.
  func resume() {
    guard resumesLater, !isReleased else { return }
    resumesLater = false
    try? play()
  }

  func seek(to seconds: Double, tolerance: Double?) throws {
    guard try isUsable() else { return }
    guard seconds.isFinite else {
      throw RuntimeError("Cannot seek to \(seconds) seconds.")
    }
    let time = CMTime(seconds: max(seconds, 0), preferredTimescale: 600)
    let toleranceTime = CMTime(seconds: max(tolerance ?? 0, 0), preferredTimescale: 600)
    if status == .ended {
      setStatus(.ready)
    }
    player.seek(to: time, toleranceBefore: toleranceTime, toleranceAfter: toleranceTime) { [weak self] finished in
      guard finished else { return }
      onMain {
        guard let self, !self.isReleased else { return }
        NowPlayingCenter.shared.refresh(self)
        self.timeListeners.emit(self.time)
      }
    }
  }

  func replay() throws {
    try seek(to: 0, tolerance: nil)
    try play()
  }

  private func updateBuffering() {
    let waiting = player.timeControlStatus == .waitingToPlayAtSpecifiedRate
    let buffering = waiting && player.currentItem != nil && (status == .loading || status == .ready)
    guard buffering != isBuffering else { return }
    isBuffering = buffering
    stateDidChange()
  }

  private func updateTimeObserver() {
    if timeListeners.isEmpty || isReleased {
      removeTimeObserver()
      return
    }
    guard timeObserver == nil else { return }
    let interval = CMTime(seconds: max(timeUpdateInterval, 0.01), preferredTimescale: 600)
    timeObserver = player.addPeriodicTimeObserver(forInterval: interval, queue: .main) { [weak self] _ in
      guard let self, self.player.timeControlStatus == .playing else { return }
      self.timeListeners.emit(self.time)
    }
  }

  private func removeTimeObserver() {
    if let timeObserver {
      player.removeTimeObserver(timeObserver)
    }
    timeObserver = nil
  }

  // MARK: Release

  func release() {
    guard !isReleased else { return }
    pendingReady?.reject(error: RuntimeError("The player was released."))
    pendingReady = nil
    tearDown()
    wantsToPlay = false
    resumesLater = false
    isBuffering = false
    status = .released
    NowPlayingCenter.shared.resign(self)
    AudioSessionCoordinator.shared.unregister(self)
    publishState()
    stateListeners.removeAll()
    timeListeners.removeAll()
    externalPlaybackObservation?.invalidate()
    externalPlaybackObservation = nil
    onRelease?()
    onRelease = nil
    onBackgroundChange = nil
  }

  private func tearDown() {
    removeTimeObserver()
    removeItemObservers()
    for observation in playerObservations {
      observation.invalidate()
    }
    playerObservations = []
    if let rateObserver {
      NotificationCenter.default.removeObserver(rateObserver)
    }
    rateObserver = nil
    player.pause()
    player.replaceCurrentItem(with: nil)
  }

  #if DEBUG
  private func checkBackgroundAudioConfiguration() throws {
    guard staysActiveInBackground || showNowPlayingNotification else { return }
    let modes = Bundle.main.object(forInfoDictionaryKey: "UIBackgroundModes") as? [String] ?? []
    guard !modes.contains("audio") else { return }
    let setting = staysActiveInBackground ? "staysActiveInBackground" : "showNowPlayingNotification"
    throw RuntimeError(
      "\(setting) needs the audio background mode. Add \"audio\" to UIBackgroundModes in Info.plist. " +
        "See the background playback guide in the media docs."
    )
  }
  #endif

  /// Calls on a released player are programming mistakes. They throw in Debug builds and do nothing in Release.
  private func isUsable() throws -> Bool {
    guard isReleased else { return true }
    #if DEBUG
    throw RuntimeError("This player was released and cannot be used again. Create a new player instead.")
    #else
    return false
    #endif
  }
}

extension PlayerError {
  init(_ error: (any Error)?, fallback: String) {
    guard let error else {
      self.init(code: "unknown", message: fallback)
      return
    }
    let nsError = error as NSError
    self.init(code: "\(nsError.domain).\(nsError.code)", message: nsError.localizedDescription)
  }
}
