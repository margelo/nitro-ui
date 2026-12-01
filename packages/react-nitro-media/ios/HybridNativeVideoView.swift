internal import AVFoundation
internal import AVKit
internal import NitroModules
internal import ReactNitroRenderer
internal import UIKit

/// A view whose backing layer is an `AVPlayerLayer`.
final class PlayerLayerView: UIView {
  override class var layerClass: AnyClass { AVPlayerLayer.self }

  var playerLayer: AVPlayerLayer {
    // `layerClass` guarantees the type.
    layer as! AVPlayerLayer
  }
}

/// The system player presented for full screen. Reports when it goes away.
private final class FullscreenPlayerViewController: AVPlayerViewController {
  var onDismiss: (() -> Void)?

  override func viewDidDisappear(_ animated: Bool) {
    super.viewDidDisappear(animated)
    if isBeingDismissed || presentingViewController == nil {
      onDismiss?()
      onDismiss = nil
    }
  }
}

final class HybridNativeVideoView: HybridNativeVideoViewSpec, VideoSurface {
  typealias AllowedChildrenType = Never

  let view = PlayerLayerView()
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  private var readyObservation: NSKeyValueObservation?
  private var pictureInPicture: AVPictureInPictureController?
  private lazy var pictureInPictureDelegate = PictureInPictureDelegate(owner: self)
  private weak var fullscreenController: FullscreenPlayerViewController?

  override init() throws {
    try super.init()
    view.clipsToBounds = true
    view.playerLayer.videoGravity = .resizeAspect
    readyObservation = view.playerLayer.observe(\.isReadyForDisplay, options: [.new]) { [weak self] layer, _ in
      let isReady = layer.isReadyForDisplay
      onMain {
        guard isReady else { return }
        self?.call(self?.onFirstFrameRender)
      }
    }
  }

  deinit {
    readyObservation?.invalidate()
  }

  private var mediaPlayer: HybridMediaPlayer? {
    guard let player = player as? HybridMediaPlayer, player.isShowing(in: self) else { return nil }
    return player
  }

  var player: (any HybridMediaPlayerSpec)? {
    didSet {
      guard player !== oldValue else { return }
      if let previous = oldValue as? HybridMediaPlayer {
        previous.engine.isInPictureInPicture = false
        previous.detach(from: self)
      }
      guard let next = player as? HybridMediaPlayer, next.attach(to: self) else {
        view.playerLayer.player = nil
        return
      }
      view.playerLayer.player = next.avPlayer
    }
  }

  var contentFit: VideoContentFit = .contain {
    didSet {
      switch contentFit {
      case .contain:
        view.playerLayer.videoGravity = .resizeAspect
      case .cover:
        view.playerLayer.videoGravity = .resizeAspectFill
      case .fill:
        view.playerLayer.videoGravity = .resize
      }
    }
  }

  var onFirstFrameRender: (any Callback<(), Void>)?

  func playerWasTaken() {
    view.playerLayer.player = nil
  }

  func appBackgroundDidChange(_ isInBackground: Bool) {
    guard let player = mediaPlayer, pictureInPicture?.isPictureInPictureActive != true else { return }
    view.playerLayer.player = isInBackground ? nil : player.avPlayer
  }

  // MARK: Picture in picture

  var allowsPictureInPicture = false {
    didSet { updatePictureInPicture() }
  }

  var startsPictureInPictureAutomatically = false {
    didSet { pictureInPicture?.canStartPictureInPictureAutomaticallyFromInline = startsPictureInPictureAutomatically }
  }

  var isPictureInPictureActive: Bool { pictureInPicture?.isPictureInPictureActive ?? false }
  var onPictureInPictureStart: (any Callback<(), Void>)?
  var onPictureInPictureStop: (any Callback<(), Void>)?

  func startPictureInPicture() throws {
    guard allowsPictureInPicture else {
      throw RuntimeError("Set allowsPictureInPicture on the VideoView before starting picture in picture.")
    }
    guard AVPictureInPictureController.isPictureInPictureSupported(), let controller = pictureInPicture else {
      throw RuntimeError("This device does not support picture in picture.")
    }
    guard mediaPlayer != nil else {
      throw RuntimeError("The VideoView has no player to show in picture in picture.")
    }
    #if DEBUG
    let modes = Bundle.main.object(forInfoDictionaryKey: "UIBackgroundModes") as? [String] ?? []
    if !modes.contains("audio") {
      throw RuntimeError(
        "Picture in picture needs the audio background mode. Add \"audio\" to UIBackgroundModes in Info.plist."
      )
    }
    #endif
    guard controller.isPictureInPicturePossible else {
      throw RuntimeError("Picture in picture is not possible right now. The player must be ready and the view visible.")
    }
    controller.startPictureInPicture()
  }

  func stopPictureInPicture() throws {
    pictureInPicture?.stopPictureInPicture()
  }

  private func updatePictureInPicture() {
    guard allowsPictureInPicture, AVPictureInPictureController.isPictureInPictureSupported() else {
      pictureInPicture?.stopPictureInPicture()
      pictureInPicture = nil
      return
    }
    guard pictureInPicture == nil, let controller = AVPictureInPictureController(playerLayer: view.playerLayer) else { return }
    controller.delegate = pictureInPictureDelegate
    controller.canStartPictureInPictureAutomaticallyFromInline = startsPictureInPictureAutomatically
    pictureInPicture = controller
  }

  fileprivate func pictureInPictureWillStart() {
    // Marks the player before the app finishes going to the background, so it keeps playing.
    mediaPlayer?.engine.isInPictureInPicture = true
  }

  fileprivate func pictureInPictureDidStart() {
    call(onPictureInPictureStart)
  }

  fileprivate func pictureInPictureDidStop() {
    mediaPlayer?.engine.isInPictureInPicture = false
    call(onPictureInPictureStop)
  }

  // MARK: Full screen

  var isFullscreen: Bool { fullscreenController != nil }
  var onFullscreenEnter: (any Callback<(), Void>)?
  var onFullscreenExit: (any Callback<(), Void>)?

  func enterFullscreen() throws {
    guard fullscreenController == nil else { return }
    guard let player = mediaPlayer else {
      throw RuntimeError("The VideoView has no player to show full screen.")
    }
    guard var presenter = view.window?.rootViewController else {
      throw RuntimeError("The VideoView must be on screen to enter full screen.")
    }
    while let presented = presenter.presentedViewController {
      presenter = presented
    }
    let controller = FullscreenPlayerViewController()
    controller.player = player.avPlayer
    controller.allowsPictureInPicturePlayback = allowsPictureInPicture
    controller.videoGravity = view.playerLayer.videoGravity
    controller.modalPresentationStyle = .fullScreen
    controller.onDismiss = { [weak self] in
      self?.call(self?.onFullscreenExit)
    }
    fullscreenController = controller
    presenter.present(controller, animated: true)
    call(onFullscreenEnter)
  }

  func exitFullscreen() throws {
    fullscreenController?.dismiss(animated: true)
  }

  private func call(_ callback: (any Callback<(), Void>)?) {
    guard let callback else { return }
    do {
      try callback.callSync(())
    } catch {
      UIErrorHandler.report(error)
    }
  }
}

/// `AVPictureInPictureControllerDelegate` must be an `NSObject`, which hybrid views are not.
private final class PictureInPictureDelegate: NSObject, AVPictureInPictureControllerDelegate {
  private weak var owner: HybridNativeVideoView?

  init(owner: HybridNativeVideoView) {
    self.owner = owner
  }

  func pictureInPictureControllerWillStartPictureInPicture(_ controller: AVPictureInPictureController) {
    owner?.pictureInPictureWillStart()
  }

  func pictureInPictureControllerDidStartPictureInPicture(_ controller: AVPictureInPictureController) {
    owner?.pictureInPictureDidStart()
  }

  func pictureInPictureControllerDidStopPictureInPicture(_ controller: AVPictureInPictureController) {
    owner?.pictureInPictureDidStop()
  }

  func pictureInPictureController(
    _ controller: AVPictureInPictureController,
    failedToStartPictureInPictureWithError error: any Error
  ) {
    owner?.pictureInPictureDidStop()
  }

  func pictureInPictureController(
    _ controller: AVPictureInPictureController,
    restoreUserInterfaceForPictureInPictureStopWithCompletionHandler completionHandler: @escaping (Bool) -> Void
  ) {
    completionHandler(true)
  }
}
