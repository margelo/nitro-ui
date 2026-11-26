internal import NitroModules
internal import ReactNitroRenderer
internal import UIKit
internal import VisionCamera

final class HybridFrameRendererView: HybridFrameRendererViewSpec {
  typealias AllowedChildrenType = Never

  let view: VisionCamera::FrameRendererView
  let yogaNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  override init() throws {
    self.view = MainActor.assumeIsolated { VisionCamera::FrameRendererView(frame: .zero) }
    try super.init()
  }

  var renderer: (any HybridFrameRendererSpec)? {
    didSet {
      let frameRenderer = (renderer as? any NativeFrameRenderer)?.frameRenderer
      MainActor.assumeIsolated {
        view.renderer = frameRenderer
      }
    }
  }

  func dispose() {
    renderer = nil
  }
}
