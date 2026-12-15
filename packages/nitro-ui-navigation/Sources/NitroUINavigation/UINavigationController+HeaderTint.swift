internal import UIKit

extension UINavigationController {
  /// Tints the bar and the back button for a screen in this stack. `nil` restores the system color.
  func applyHeaderTint(_ tint: UIColor?, for controller: UIViewController) {
    navigationBar.tintColor = tint
    // From iOS 26 the back button ignores the bar's tint and uses the tint of the back item of the screen below.
    guard #available(iOS 26, *) else { return }
    let controllers = viewControllers
    guard let index = controllers.firstIndex(of: controller), index > 0 else { return }
    let item = controllers[index - 1].navigationItem
    if tint == nil && item.backBarButtonItem == nil { return }
    let back = item.backBarButtonItem ?? UIBarButtonItem()
    back.tintColor = tint
    item.backBarButtonItem = back
  }
}
