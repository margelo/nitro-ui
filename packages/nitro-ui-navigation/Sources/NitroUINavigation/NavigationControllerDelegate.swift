internal import UIKit

final class NavigationControllerDelegate: NSObject, UINavigationControllerDelegate, UIGestureRecognizerDelegate {
  var onWillShow: ((UIViewController, Bool) -> Void)?
  var onDidShow: (() -> Void)?
  var isGestureEnabled: ((UIViewController) -> Bool)?

  private weak var navigationController: UINavigationController?
  private weak var systemEdgeDelegate: (any UIGestureRecognizerDelegate)?
  private weak var systemContentDelegate: (any UIGestureRecognizerDelegate)?

  func updatePopGestures(in controller: UINavigationController) {
    let gestureEnabled = controller.topViewController.map { isGestureEnabled?($0) ?? true } ?? true
    guard controller.isNavigationBarHidden || !gestureEnabled else {
      restorePopGestures()
      return
    }
    navigationController = controller
    if let edge = controller.interactivePopGestureRecognizer, edge.delegate !== self {
      systemEdgeDelegate = edge.delegate
      edge.delegate = self
    }
    if #available(iOS 26.0, *),
       let content = controller.interactiveContentPopGestureRecognizer, content.delegate !== self {
      systemContentDelegate = content.delegate
      content.delegate = self
    }
  }

  func restorePopGestures() {
    guard let controller = navigationController else { return }
    if let edge = controller.interactivePopGestureRecognizer, edge.delegate === self {
      edge.delegate = systemEdgeDelegate
    }
    if #available(iOS 26.0, *),
       let content = controller.interactiveContentPopGestureRecognizer, content.delegate === self {
      content.delegate = systemContentDelegate
    }
    navigationController = nil
    systemEdgeDelegate = nil
    systemContentDelegate = nil
  }

  func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
    guard let controller = navigationController else { return false }
    let gestureEnabled = controller.topViewController.map { isGestureEnabled?($0) ?? true } ?? true
    return gestureEnabled && controller.viewControllers.count > 1 && controller.transitionCoordinator == nil
  }

  func navigationController(_ navigationController: UINavigationController,
                            willShow viewController: UIViewController,
                            animated: Bool) {
    onWillShow?(viewController, animated)
  }

  func navigationController(_ navigationController: UINavigationController,
                            didShow viewController: UIViewController,
                            animated: Bool) {
    updatePopGestures(in: navigationController)
    onDidShow?()
  }
}
