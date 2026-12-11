internal import UIKit

/// Lets the stack keep screens that the user tries to go back from. The back button, its history menu and the back
/// swipes take screens off through these methods, while the stack itself only sets the whole list of screens.
final class StackNavigationController: UINavigationController {
  /// Returns whether the given number of screens can leave the top of the stack.
  var shouldPop: ((Int) -> Bool)?

  override func popViewController(animated: Bool) -> UIViewController? {
    if viewControllers.count > 1, shouldPop?(1) == false { return nil }
    return super.popViewController(animated: animated)
  }

  override func popToViewController(_ viewController: UIViewController, animated: Bool) -> [UIViewController]? {
    if let index = viewControllers.firstIndex(of: viewController) {
      let count = viewControllers.count - 1 - index
      if count > 0, shouldPop?(count) == false { return nil }
    }
    return super.popToViewController(viewController, animated: animated)
  }

  override func popToRootViewController(animated: Bool) -> [UIViewController]? {
    if viewControllers.count > 1, shouldPop?(viewControllers.count - 1) == false { return nil }
    return super.popToRootViewController(animated: animated)
  }
}
