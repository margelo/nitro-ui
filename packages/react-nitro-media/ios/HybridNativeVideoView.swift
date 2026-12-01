internal import AVFoundation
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

final class HybridNativeVideoView: HybridNativeVideoViewSpec, VideoSurface {
  typealias AllowedChildrenType = Never

  let view = PlayerLayerView()
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  private var readyObservation: NSKeyValueObservation?

  override init() throws {
    try super.init()
    view.clipsToBounds = true
    view.playerLayer.videoGravity = .resizeAspect
    readyObservation = view.playerLayer.observe(\.isReadyForDisplay, options: [.new]) { [weak self] layer, _ in
      let isReady = layer.isReadyForDisplay
      onMain {
        guard isReady, let callback = self?.onFirstFrameRender else { return }
        do {
          try callback.callSync(())
        } catch {
          UIErrorHandler.report(error)
        }
      }
    }
  }

  deinit {
    readyObservation?.invalidate()
  }

  var player: (any HybridMediaPlayerSpec)? {
    didSet {
      guard player !== oldValue else { return }
      if let previous = oldValue as? HybridMediaPlayer {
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
    guard let player = player as? HybridMediaPlayer, player.isShowing(in: self) else { return }
    view.playerLayer.player = isInBackground ? nil : player.avPlayer
  }
}
