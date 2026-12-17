internal import UIKit

final class SplitViewControllerDelegate: NSObject, UISplitViewControllerDelegate {
  var onCollapsedChanged: ((Bool) -> Void)?
  var onDidHideInspector: (() -> Void)?

  // UIKit asks these two before it shows the other arrangement, so the screens can move first.
  func splitViewController(_ svc: UISplitViewController,
                           topColumnForCollapsingToProposedTopColumn proposedTopColumn: UISplitViewController.Column) -> UISplitViewController.Column {
    onCollapsedChanged?(true)
    return .compact
  }

  func splitViewController(_ svc: UISplitViewController,
                           displayModeForExpandingToProposedDisplayMode proposedDisplayMode: UISplitViewController.DisplayMode) -> UISplitViewController.DisplayMode {
    onCollapsedChanged?(false)
    return proposedDisplayMode
  }

  // UIKit can change the arrangement without asking first, and still reports it here.
  func splitViewControllerDidCollapse(_ svc: UISplitViewController) {
    onCollapsedChanged?(true)
  }

  func splitViewControllerDidExpand(_ svc: UISplitViewController) {
    onCollapsedChanged?(false)
  }

  @available(iOS 26.0, *)
  func splitViewController(_ svc: UISplitViewController, didHide column: UISplitViewController.Column) {
    if column == .inspector { onDidHideInspector?() }
  }
}
