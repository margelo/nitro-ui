internal import UIKit

final class NavigationControllerDelegate: NSObject, UINavigationControllerDelegate {
  var onDidShow: (() -> Void)?

  func navigationController(_ navigationController: UINavigationController,
                            didShow viewController: UIViewController,
                            animated: Bool) {
    onDidShow?()
  }
}
