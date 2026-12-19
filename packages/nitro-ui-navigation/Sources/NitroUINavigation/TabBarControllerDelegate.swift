internal import UIKit

final class TabBarControllerDelegate: NSObject, UITabBarControllerDelegate {
  var onDidSelect: ((UIViewController) -> Void)?

  func tabBarController(_ tabBarController: UITabBarController,
                        didSelect viewController: UIViewController) {
    // From iOS 26 the controller shows `tabs`, which report the selection below.
    if #available(iOS 26, *) { return }
    onDidSelect?(viewController)
  }

  @available(iOS 18, *)
  func tabBarController(_ tabBarController: UITabBarController,
                        didSelectTab selectedTab: UITab, previousTab: UITab?) {
    guard #available(iOS 26, *), let controller = selectedTab.viewController else { return }
    onDidSelect?(controller)
  }
}
