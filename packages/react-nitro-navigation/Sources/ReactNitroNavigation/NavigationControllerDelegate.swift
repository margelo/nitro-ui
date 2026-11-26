internal import UIKit

final class NavigationControllerDelegate: NSObject, UINavigationControllerDelegate {
  var onWillShow: ((UIViewController, Bool) -> Void)?
  var onDidShow: (() -> Void)?

  func navigationController(_ navigationController: UINavigationController,
                            willShow viewController: UIViewController,
                            animated: Bool) {
    onWillShow?(viewController, animated)
  }

  func navigationController(_ navigationController: UINavigationController,
                            didShow viewController: UIViewController,
                            animated: Bool) {
    onDidShow?()
  }
}
