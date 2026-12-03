internal import UIKit

final class NavigationControllerDelegate: NSObject, UINavigationControllerDelegate, UIGestureRecognizerDelegate {
  var onWillShow: ((UIViewController, Bool) -> Void)?
  var onDidShow: (() -> Void)?
  var stackAnimator: ((UINavigationController.Operation, UIViewController, UIViewController) -> (any UIViewControllerAnimatedTransitioning)?)?

  private weak var navigationController: UINavigationController?
  private weak var systemEdgeDelegate: (any UIGestureRecognizerDelegate)?
  private weak var systemContentDelegate: (any UIGestureRecognizerDelegate)?
  private var checkingPopGesture = false

  func updatePopGestures(in controller: UINavigationController) {
    guard controller.isNavigationBarHidden || stackAnimator != nil else {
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
    guard let controller = navigationController, controller.viewControllers.count > 1,
          controller.transitionCoordinator == nil else { return false }
    if controller.isNavigationBarHidden { return true }
    // UIKit can ask for the pop animator before the recognizer enters .began.
    checkingPopGesture = true
    defer { checkingPopGesture = false }
    return systemDelegate(for: gestureRecognizer)?.gestureRecognizerShouldBegin?(gestureRecognizer) ?? true
  }

  func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer,
                         shouldBeRequiredToFailBy otherGestureRecognizer: UIGestureRecognizer) -> Bool {
    if #available(iOS 26.0, *), let controller = navigationController, stackAnimator != nil,
       gestureRecognizer === controller.interactiveContentPopGestureRecognizer,
       let scroll = otherGestureRecognizer.view as? UIScrollView, otherGestureRecognizer === scroll.panGestureRecognizer,
       scroll.isDescendant(of: controller.view), !scroll.alwaysBounceHorizontal,
       scroll.contentSize.width <= scroll.bounds.inset(by: scroll.adjustedContentInset).width {
      // Give a horizontal back swipe priority over a vertical scroll view's pan.
      return true
    }
    return systemDelegate(for: gestureRecognizer)?.gestureRecognizer?(gestureRecognizer, shouldBeRequiredToFailBy: otherGestureRecognizer) ?? false
  }

  func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer,
                         shouldRequireFailureOf otherGestureRecognizer: UIGestureRecognizer) -> Bool {
    return systemDelegate(for: gestureRecognizer)?.gestureRecognizer?(gestureRecognizer, shouldRequireFailureOf: otherGestureRecognizer) ?? false
  }

  func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer,
                         shouldRecognizeSimultaneouslyWith otherGestureRecognizer: UIGestureRecognizer) -> Bool {
    return systemDelegate(for: gestureRecognizer)?.gestureRecognizer?(gestureRecognizer, shouldRecognizeSimultaneouslyWith: otherGestureRecognizer) ?? false
  }

  func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
    return systemDelegate(for: gestureRecognizer)?.gestureRecognizer?(gestureRecognizer, shouldReceive: touch) ?? true
  }

  private func systemDelegate(for gestureRecognizer: UIGestureRecognizer) -> (any UIGestureRecognizerDelegate)? {
    if gestureRecognizer === navigationController?.interactivePopGestureRecognizer { return systemEdgeDelegate }
    return systemContentDelegate
  }

  func navigationController(_ navigationController: UINavigationController,
                            animationControllerFor operation: UINavigationController.Operation,
                            from fromViewController: UIViewController,
                            to toViewController: UIViewController) -> (any UIViewControllerAnimatedTransitioning)? {
    func isTracking(_ gesture: UIGestureRecognizer?) -> Bool {
      return gesture?.state == .began || gesture?.state == .changed
    }
    if operation == .pop {
      if checkingPopGesture || isTracking(navigationController.interactivePopGestureRecognizer) { return nil }
      if #available(iOS 26.0, *), isTracking(navigationController.interactiveContentPopGestureRecognizer) { return nil }
    }
    return stackAnimator?(operation, fromViewController, toViewController)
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
