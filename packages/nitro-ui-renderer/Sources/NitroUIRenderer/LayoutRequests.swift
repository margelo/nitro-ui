internal import Foundation

/// The layout passes that native views asked for with ``View/invalidateLayout()``. Main thread only.
final class LayoutRequests {
  static let shared = LayoutRequests()

  private struct Request {
    weak var view: (any View)?
  }

  // Core Animation commits the main thread's implicit transaction from a run loop observer with these activities at
  // order 2,000,000. UIKit versions that register `_beforeCACommitHandler` run it at 1,999,000. A lower order runs
  // ahead of both.
  private static let activities = CFRunLoopActivity.beforeWaiting.rawValue | CFRunLoopActivity.exit.rawValue
  private static let order: CFIndex = 1_998_000

  private var requests: [Request] = []
  private var observer: CFRunLoopObserver?

  func add(_ view: any View) {
    // Typing can change the text more than once per edit. One request covers the view until its pass ran.
    if let last = requests.last, last.view === view { return }
    if observer == nil { observe() }
    // A request from `layoutSubviews` during the commit comes after the observer ran in this run loop pass. Without
    // a wake up the run loop would go to sleep with the request pending.
    if requests.isEmpty { CFRunLoopWakeUp(CFRunLoopGetMain()) }
    let request = Request(view: view)
    requests.append(request)
  }

  private func observe() {
    // The observer lives as long as the process, like this object.
    let observer = CFRunLoopObserverCreateWithHandler(kCFAllocatorDefault, Self.activities, true, Self.order) { _, _ in
      LayoutRequests.shared.run()
    }
    CFRunLoopAddObserver(CFRunLoopGetMain(), observer, CFRunLoopMode.commonModes)
    self.observer = observer
  }

  private func run() {
    if requests.isEmpty { return }
    // A request that one of these passes causes waits for the next run loop pass, so a view that answers each new
    // frame with a request cannot hold the main thread.
    let current = requests
    requests = []
    for request in current {
      // A React update that ran first left the tree clean, and this does nothing.
      request.view?.layoutNode.layoutIfNeeded()
    }
  }
}
