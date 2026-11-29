internal import Foundation
internal import NitroModules
internal import NitroUIRenderer
internal import UIKit

final class HybridNavigationStack: HybridNavigationStackSpec {
  typealias AllowedChildrenType = HybridNavigationScreen

  let view = UIView()
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  private let navigationController = UINavigationController()
  private let delegate = NavigationControllerDelegate()
  private var screens: [HybridNavigationScreen] = []
  private var expectedCount = 0
  private var listeners: [UUID: any Callback<Double, Void>] = [:]

  override init() throws {
    try super.init()
    navigationController.delegate = delegate
    delegate.onWillShow = { [weak self] controller, animated in
      guard let self else { return }
      guard let screen = screens.first(where: { $0.viewController.viewController === controller }) else { return }
      navigationController.setNavigationBarHidden(!screen.headerShown, animated: animated)
      updateBarTint(for: controller)
    }
    delegate.onDidShow = { [weak self] in self?.didShow() }
  }

  func attachTo(parent: any HybridViewControllerSpec) throws {
    let parentController = parent.viewController
    parentController.addChild(navigationController)
    navigationController.view.frame = view.bounds
    navigationController.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.addSubview(navigationController.view)
    navigationController.didMove(toParent: parentController)
    delegate.updatePopGestures(in: navigationController)
  }

  func removeFromParent() throws {
    delegate.restorePopGestures()
    navigationController.willMove(toParent: nil)
    navigationController.view.removeFromSuperview()
    navigationController.removeFromParent()
  }

  func appendChild(child: any HybridViewSpec) throws {
    guard let screen = child as? HybridNavigationScreen else {
      throw RuntimeError("A navigation stack only accepts navigation screens.")
    }
    screens.removeAll { $0 === screen }
    screens.append(screen)
    screen.parentReference = self
    updateControllers()
  }

  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    if child === beforeChild { return }
    guard let screen = child as? HybridNavigationScreen else {
      throw RuntimeError("A navigation stack only accepts navigation screens.")
    }
    screens.removeAll { $0 === screen }
    guard let index = screens.firstIndex(where: { $0 === beforeChild }) else {
      throw RuntimeError("The screen to insert before is not in this stack.")
    }
    screens.insert(screen, at: index)
    screen.parentReference = self
    updateControllers()
  }

  func removeChild(child: any HybridViewSpec) throws {
    screens.removeAll { $0 === child }
    child.parentReference = nil
    updateControllers()
  }

  func addOnPopListener(listener: any Callback<Double, Void>) throws -> ListenerSubscription {
    let id = UUID()
    listeners[id] = listener
    let remove: any Callback<(), Void> = .native { [weak self] in
      self?.listeners.removeValue(forKey: id)
    }
    return ListenerSubscription(remove: remove)
  }

  private func updateBarTint(for controller: UIViewController) {
    applyBarTint(for: controller)
    // A cancelled back swipe keeps the previous screen on top.
    navigationController.transitionCoordinator?.notifyWhenInteractionChanges { [weak self] context in
      guard context.isCancelled, let self, let previous = context.viewController(forKey: .from) else { return }
      applyBarTint(for: previous)
    }
  }

  /// Applies a screen's header tint after it changes, if that screen is on top.
  func headerTintChanged(in controller: UIViewController) {
    guard navigationController.topViewController === controller else { return }
    applyBarTint(for: controller)
  }

  private func applyBarTint(for controller: UIViewController) {
    let tint = screens.first { $0.viewController.viewController === controller }?.headerTint
    navigationController.navigationBar.tintColor = tint
    // From iOS 26 the back button ignores the bar's tint and uses the tint of the back item of the screen below.
    guard #available(iOS 26, *) else { return }
    let controllers = navigationController.viewControllers
    guard let index = controllers.firstIndex(of: controller), index > 0 else { return }
    let item = controllers[index - 1].navigationItem
    if tint == nil && item.backBarButtonItem == nil { return }
    let back = item.backBarButtonItem ?? UIBarButtonItem()
    back.tintColor = tint
    item.backBarButtonItem = back
  }

  private func updateControllers() {
    let controllers = screens.map { $0.viewController.viewController }
    expectedCount = controllers.count
    let animated = navigationController.view.window != nil
    navigationController.setViewControllers(controllers, animated: animated)
  }

  private func didShow() {
    let count = navigationController.viewControllers.count
    let removedCount = expectedCount - count
    expectedCount = count
    guard removedCount > 0 else { return }
    let currentListeners = Array(listeners.values)
    let removedCountValue = Double(removedCount)
    for listener in currentListeners {
      do {
        try listener.callSync(removedCountValue)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }
}
