internal import UIKit

/// The layout passes that native views asked for with ``View/invalidateLayout()``. Main thread only.
///
/// A pass has to run before the commit that draws the content it was requested for. UIKit commits a frame from a run
/// loop source, and after a key press that source can run before any run loop observer. So a request marks the view
/// of the view controller above it for layout. Core Animation lays that view out inside the commit, ahead of drawing,
/// and the view controller runs the pending passes there. A run loop observer runs the passes that no view
/// controller's layout picked up.
final class LayoutRequests {
  static let shared = LayoutRequests()

  private struct Request {
    weak var view: (any View)?
  }

  // Once per turn of the run loop, and where Core Animation's own observer commits at order 2,000,000: before the
  // run loop waits and when it exits. A lower order runs ahead of that commit.
  private static let activities =
    CFRunLoopActivity.beforeSources.rawValue | CFRunLoopActivity.beforeWaiting.rawValue | CFRunLoopActivity.exit.rawValue
  private static let order: CFIndex = 1_998_000
  // Edits and commits do not add up to this many passes within one turn of the run loop. A view that answers each new
  // frame with another request does, and would otherwise never let the commit finish.
  private static let layoutPassLimit = 8

  private var requests: [Request] = []
  private var observer: CFRunLoopObserver?
  private var isRunning = false
  // The passes that ran from a view controller's layout in this turn of the run loop.
  private var layoutPasses = 0

  func add(_ view: any View) {
    if layoutPasses < Self.layoutPassLimit {
      viewController(above: view.view)?.view.setNeedsLayout()
    }
    // Typing can change the text more than once per edit. One request covers the view until its pass ran.
    if let last = requests.last, last.view === view { return }
    if observer == nil { observe() }
    // The run loop must not go to sleep with a request that only the observer will run.
    if requests.isEmpty { CFRunLoopWakeUp(CFRunLoopGetMain()) }
    let request = Request(view: view)
    requests.append(request)
  }

  /// Runs the pending passes from the layout of a view controller's view.
  func runFromLayout() {
    if requests.isEmpty || isRunning { return }
    layoutPasses += 1
    // UIKit also lays this view out inside its own animation blocks, such as the one that moves what follows the
    // keyboard. The new frames belong to the content and must not animate along.
    UIView.performWithoutAnimation { runPending() }
  }

  private func observe() {
    // The observer lives as long as the process, like this object.
    let observer = CFRunLoopObserverCreateWithHandler(kCFAllocatorDefault, Self.activities, true, Self.order) { _, _ in
      LayoutRequests.shared.runFromObserver()
    }
    CFRunLoopAddObserver(CFRunLoopGetMain(), observer, CFRunLoopMode.commonModes)
    self.observer = observer
  }

  private func runFromObserver() {
    layoutPasses = 0
    if requests.isEmpty || isRunning { return }
    runPending()
  }

  private func runPending() {
    isRunning = true
    defer { isRunning = false }
    // A request that one of these passes causes gets a pass of its own.
    let current = requests
    requests = []
    for request in current {
      // A React update that ran first left the tree clean, and this does nothing.
      request.view?.layoutNode.layoutIfNeeded()
    }
  }

  /// The renderer's nearest view controller whose view holds `view`.
  private func viewController(above view: UIView) -> CustomViewController? {
    var responder: UIResponder? = view
    while let current = responder {
      if let controller = current as? CustomViewController { return controller }
      responder = current.next
    }
    return nil
  }
}
