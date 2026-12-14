internal import Foundation
internal import NitroModules
internal import NitroUIRenderer
internal import UIKit

final class HybridNavigationStack: HybridNavigationStackSpec {
  typealias AllowedChildrenType = HybridNavigationScreen

  let view = NavigationStackHostView()
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  private let navigationController = UINavigationController()
  private let delegate = NavigationControllerDelegate()
  private let modalDelegate = ModalPresentationDelegate()
  /// The screens in React's order. A closing screen stays here until React removes it.
  private var children: [HybridNavigationScreen] = []
  /// The children the stack shows: not closing, and not taken away by native back or a dismissed sheet.
  private var screens: [HybridNavigationScreen] = []
  // Each presented modal sits in its own navigation controller, which shows its title bar.
  private var presentedModals: [(screen: HybridNavigationScreen, controller: UINavigationController)] = []
  private var isClosingModals = false
  private var expectedCount = 0
  private var listeners: [UUID: any Callback<Double, Void>] = [:]

  override init() throws {
    try super.init()
    view.onAttach = { [weak self] in self?.updateModals(animated: false) }
    navigationController.delegate = delegate
    delegate.onWillShow = { [weak self] controller, animated in
      guard let self else { return }
      guard let screen = screens.first(where: { $0.viewController.viewController === controller }) else { return }
      navigationController.setNavigationBarHidden(!screen.headerShown, animated: animated)
      updateBarTint(for: controller)
    }
    delegate.onDidShow = { [weak self] in self?.didShow() }
    modalDelegate.onDidDismiss = { [weak self] controller in self?.didDismissModal(controller) }
  }

  func attachTo(parent: any HybridViewControllerSpec) throws {
    let parentController = parent.viewController
    parentController.addChild(navigationController)
    navigationController.view.frame = view.bounds
    navigationController.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.addSubview(navigationController.view)
    navigationController.didMove(toParent: parentController)
    delegate.updatePopGestures(in: navigationController)
    updateModals(animated: false)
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
    children.removeAll { $0 === screen }
    children.append(screen)
    show(screen)
  }

  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    if child === beforeChild { return }
    guard let screen = child as? HybridNavigationScreen else {
      throw RuntimeError("A navigation stack only accepts navigation screens.")
    }
    children.removeAll { $0 === screen }
    guard let index = children.firstIndex(where: { $0 === beforeChild }) else {
      throw RuntimeError("The screen to insert before is not in this stack.")
    }
    children.insert(screen, at: index)
    show(screen)
  }

  /// Shows a child at its place in React's order. A closing child only moves among the children.
  private func show(_ screen: HybridNavigationScreen) {
    screen.parentReference = self
    screens.removeAll { $0 === screen }
    if !screen.isClosing {
      let earlier = children.prefix { $0 !== screen }
      let position = screens.filter { shown in earlier.contains { $0 === shown } }.count
      screens.insert(screen, at: position)
    }
    updateControllers()
  }

  func removeChild(child: any HybridViewSpec) throws {
    child.parentReference = nil
    guard let screen = child as? HybridNavigationScreen else { return }
    children.removeAll { $0 === screen }
    remove(screen)
  }

  /// A closing screen leaves the shown screens, which animates it out, before React removes it. It is shown again if
  /// its route comes back while it leaves.
  func closingChanged(_ screen: HybridNavigationScreen) {
    if screen.isClosing {
      remove(screen)
      return
    }
    // UIKit can't push a controller while it pops it, so a screen that comes back then shows once the pop has ended.
    let coordinator = navigationController.transitionCoordinator
    if let coordinator, coordinator.viewController(forKey: .from) === screen.viewController.viewController {
      coordinator.animate(alongsideTransition: nil) { [weak self] _ in self?.showAgain(screen) }
    } else {
      showAgain(screen)
    }
  }

  private func showAgain(_ screen: HybridNavigationScreen) {
    guard !screen.isClosing, children.contains(where: { $0 === screen }) else { return }
    show(screen)
  }

  private func remove(_ screen: HybridNavigationScreen) {
    guard screens.contains(where: { $0 === screen }) else { return }
    screens.removeAll { $0 === screen }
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
    navigationController.applyHeaderTint(tint, for: controller)
  }

  private func updateControllers() {
    // The first screen is always pushed, so a modal always has a screen to cover.
    let cards = screens.filter { $0 === screens.first || $0.presentation == .card }
    let controllers = cards.map { $0.viewController.viewController }
    expectedCount = controllers.count
    let animated = navigationController.view.window != nil
    navigationController.setViewControllers(controllers, animated: animated)
    updateModals(animated: animated)
  }

  private func updateModals(animated: Bool) {
    // UIKit can't open a sheet while one is closing, so changes that come in meanwhile run once it's closed.
    if isClosingModals { return }
    let modals = screens.filter { $0 !== screens.first && $0.presentation == .modal }
    // Sheets stack, so only the open ones that match from the bottom can stay.
    var kept = 0
    for modal in presentedModals {
      if kept == modals.count || modal.screen !== modals[kept] { break }
      kept += 1
    }
    guard kept < presentedModals.count else {
      guard navigationController.viewIfLoaded?.window != nil else { return }
      present(Array(modals.dropFirst(kept)), animated: animated)
      return
    }
    // Closing a sheet also closes every sheet above it.
    let presenter = kept == 0 ? navigationController : presentedModals[kept - 1].controller
    presentedModals.removeLast(presentedModals.count - kept)
    isClosingModals = true
    presenter.dismiss(animated: animated) {
      self.isClosingModals = false
      self.updateModals(animated: animated)
    }
  }

  private func present(_ added: [HybridNavigationScreen], animated: Bool) {
    for screen in added {
      let controller = UINavigationController(rootViewController: screen.viewController.viewController)
      controller.setNavigationBarHidden(!screen.headerShown, animated: false)
      controller.presentationController?.delegate = modalDelegate
      let sheet = controller.sheetPresentationController!
      screen.applySheetOptions(to: sheet)
      sheet.selectedDetentIdentifier = screen.initialSheetDetent()
      let presenter = presentedModals.last?.controller ?? navigationController
      presenter.present(controller, animated: animated && screen === added.last)
      presentedModals.append((screen, controller))
    }
  }

  private func didDismissModal(_ controller: UIViewController) {
    let index = presentedModals.firstIndex(where: { $0.controller === controller })!
    let position = screens.firstIndex(where: { $0 === presentedModals[index].screen })!
    presentedModals.removeLast(presentedModals.count - index)
    let removed = Array(screens.dropFirst(position))
    for screen in removed { screen.parentReference = nil }
    screens.removeLast(removed.count)
    notifyPop(removed.count)
  }

  private func didShow() {
    let count = navigationController.viewControllers.count
    let removedCount = expectedCount - count
    expectedCount = count
    guard removedCount > 0 else { return }
    notifyPop(removedCount)
  }

  private func notifyPop(_ removedCount: Int) {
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

final class NavigationStackHostView: UIView {
  var onAttach: (() -> Void)?

  override func didMoveToWindow() {
    super.didMoveToWindow()
    guard window != nil else { return }
    DispatchQueue.main.async { [weak self] in
      guard let self, self.window != nil else { return }
      self.onAttach?()
    }
  }
}
