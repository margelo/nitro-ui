internal import UIKit

final class TabBarControllerDelegate: NSObject, UITabBarControllerDelegate {
  var onDidSelect: ((UIViewController) -> Void)?

  func tabBarController(_ tabBarController: UITabBarController,
                        didSelect viewController: UIViewController) {
    onDidSelect?(viewController)
  }
}
