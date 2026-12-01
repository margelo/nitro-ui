internal import AVFoundation
internal import UIKit

/// Shares the app's `AVAudioSession` between every player, and pauses or
/// resumes players for interruptions, unplugged headphones and the app going
/// to the background. Used only on the main thread.
final class AudioSessionCoordinator {
  static let shared = AudioSessionCoordinator()

  private let engines = NSHashTable<PlaybackEngine>.weakObjects()
  private var isActive = false
  private var options: AVAudioSession.CategoryOptions?
  private var isInBackground = false

  private init() {
    let center = NotificationCenter.default
    let session = AVAudioSession.sharedInstance()
    center.addObserver(forName: AVAudioSession.interruptionNotification, object: session, queue: .main) { [weak self] notification in
      self?.handleInterruption(notification)
    }
    center.addObserver(forName: AVAudioSession.routeChangeNotification, object: session, queue: .main) { [weak self] notification in
      self?.handleRouteChange(notification)
    }
    center.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in
      self?.setInBackground(true)
    }
    center.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { [weak self] _ in
      self?.setInBackground(false)
    }
  }

  func register(_ engine: PlaybackEngine) {
    engines.add(engine)
  }

  func unregister(_ engine: PlaybackEngine) {
    engines.remove(engine)
    update()
  }

  /// Applies the category and activation that the playing players need.
  func update() {
    let playing = engines.allObjects.filter { $0.wantsToPlay }
    guard !playing.isEmpty else {
      deactivate()
      return
    }
    let next = Self.options(for: playing)
    let session = AVAudioSession.sharedInstance()
    do {
      if next != options {
        try session.setCategory(.playback, mode: .default, options: next)
        options = next
      }
      if !isActive {
        try session.setActive(true)
        isActive = true
      }
    } catch {
      // Playback still works with the previous session setup, so this is not fatal.
      #if DEBUG
      print("[react-nitro-media] Could not configure the audio session: \(error)")
      #endif
    }
  }

  /// The strongest request among the audible players wins: not mixing beats ducking beats mixing.
  private static func options(for playing: [PlaybackEngine]) -> AVAudioSession.CategoryOptions {
    var result: AVAudioSession.CategoryOptions = [.mixWithOthers]
    for engine in playing {
      switch engine.audioMixingMode {
      case .donotmix:
        return []
      case .auto:
        if engine.isAudible { return [] }
      case .duckothers:
        result = [.mixWithOthers, .duckOthers]
      case .mixwithothers:
        break
      }
    }
    return result
  }

  private func deactivate() {
    guard isActive else { return }
    isActive = false
    // Lets other apps resume their audio. Fails while a player is still running, which is harmless.
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  private func handleInterruption(_ notification: Notification) {
    guard let raw = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
          let type = AVAudioSession.InterruptionType(rawValue: raw)
    else { return }
    switch type {
    case .began:
      isActive = false
      for engine in engines.allObjects {
        engine.pauseTemporarily()
      }
    case .ended:
      let rawOptions = notification.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
      guard AVAudioSession.InterruptionOptions(rawValue: rawOptions).contains(.shouldResume) else { return }
      for engine in engines.allObjects where !isInBackground || engine.playsInBackground {
        engine.resume()
      }
    @unknown default:
      break
    }
  }

  /// Pauses audible players when headphones are unplugged, like the system apps do.
  private func handleRouteChange(_ notification: Notification) {
    guard let raw = notification.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
          AVAudioSession.RouteChangeReason(rawValue: raw) == .oldDeviceUnavailable
    else { return }
    for engine in engines.allObjects where engine.wantsToPlay && engine.isAudible {
      try? engine.pause()
    }
  }

  private func setInBackground(_ background: Bool) {
    guard background != isInBackground else { return }
    isInBackground = background
    guard background else {
      for engine in engines.allObjects {
        if engine.staysActiveInBackground {
          engine.onBackgroundChange?(false)
        }
        engine.resume()
      }
      return
    }
    // Waits one run loop turn, so picture in picture that starts automatically
    // when the app leaves marks its player first.
    DispatchQueue.main.async { [weak self] in
      guard let self, self.isInBackground else { return }
      for engine in self.engines.allObjects {
        if engine.isInPictureInPicture {
          continue
        } else if engine.staysActiveInBackground {
          engine.onBackgroundChange?(true)
        } else {
          engine.pauseTemporarily()
        }
      }
    }
  }
}
