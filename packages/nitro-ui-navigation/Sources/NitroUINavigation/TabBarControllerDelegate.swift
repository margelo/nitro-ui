internal import UIKit

final class TabBarControllerDelegate: NSObject, UITabBarControllerDelegate {
  var onDidSelect: ((UIViewController) -> Void)?
  var onReselect: ((UIViewController) -> Void)?

  func tabBarController(_ tabBarController: UITabBarController,
                        shouldSelect viewController: UIViewController) -> Bool {
    if viewController === tabBarController.selectedViewController {
      onReselect?(viewController)
    }
    return true
  }

  func tabBarController(_ tabBarController: UITabBarController,
                        didSelect viewController: UIViewController) {
    onDidSelect?(viewController)
  }
}
