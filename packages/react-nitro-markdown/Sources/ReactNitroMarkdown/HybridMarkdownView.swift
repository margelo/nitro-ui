internal import NitroModules
internal import ReactNitroRenderer
internal import UIKit

final class HybridMarkdownView: HybridMarkdownViewSpec {
  typealias AllowedChildrenType = Never

  let yogaNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
  let view = MarkdownHostingView(frame: .zero)

  var blocks: [String] {
    get { return view.state.blocks }
    set { view.state.setBlocks(newValue) }
  }

  var selectable: Bool {
    get { return view.state.selectable }
    set {
      guard view.state.selectable != newValue else { return }
      view.state.selectable = newValue
    }
  }

  var animateReveal: Bool {
    get { return view.state.animateReveal }
    set { view.state.setAnimateReveal(newValue) }
  }

  func addOnContentHeightChangedListener(listener: any Callback<Double, Void>) -> ListenerSubscription {
    return view.heightListeners.add { height in
      do {
        try listener.callSync(height)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }
}
