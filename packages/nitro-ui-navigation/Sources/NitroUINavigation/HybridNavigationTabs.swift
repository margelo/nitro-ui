internal import Foundation
internal import NitroModules
internal import NitroUIRenderer
internal import UIKit

final class HybridNavigationTabs: HybridNavigationTabsSpec {
  typealias AllowedChildrenType = HybridNavigationScreen

  let view = UIView()
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  private let tabBarController = TabBarController()
  private let delegate = TabBarControllerDelegate()
  private var screens: [HybridNavigationScreen] = []
  private var listeners: [UUID: any Callback<Double, Void>] = [:]
  private var tabBarHeightListeners: [UUID: any Callback<Double, Void>] = [:]

  private(set) var tabBarHeight: Double = 0

  var selectedIndex: Double = 0 {
    didSet { updateSelection() }
  }

  override init() throws {
    try super.init()
    tabBarController.delegate = delegate
    delegate.onDidSelect = { [weak self] controller in self?.didSelect(controller) }
    tabBarController.onLayout = { [weak self] in self?.updateTabBarHeight() }
  }

  func attachTo(parent: any HybridViewControllerSpec) throws {
    let parentController = parent.viewController
    parentController.addChild(tabBarController)
    tabBarController.view.frame = view.bounds
    tabBarController.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.addSubview(tabBarController.view)
    tabBarController.didMove(toParent: parentController)
  }

  func removeFromParent() throws {
    tabBarController.willMove(toParent: nil)
    tabBarController.view.removeFromSuperview()
    tabBarController.removeFromParent()
  }

  func appendChild(child: any HybridViewSpec) throws {
    guard let screen = child as? HybridNavigationScreen else {
      throw RuntimeError("A tab navigator only accepts navigation screens.")
    }
    screens.removeAll { $0 === screen }
    screens.append(screen)
    screen.parentReference = self
    updateControllers()
  }

  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    if child === beforeChild { return }
    guard let screen = child as? HybridNavigationScreen else {
      throw RuntimeError("A tab navigator only accepts navigation screens.")
    }
    screens.removeAll { $0 === screen }
    guard let index = screens.firstIndex(where: { $0 === beforeChild }) else {
      throw RuntimeError("The screen to insert before is not in these tabs.")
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

  func addOnTabSelectedListener(listener: any Callback<Double, Void>) throws -> ListenerSubscription {
    let id = UUID()
    listeners[id] = listener
    let remove: any Callback<(), Void> = .native { [weak self] in
      self?.listeners.removeValue(forKey: id)
    }
    return ListenerSubscription(remove: remove)
  }

  func addOnTabBarHeightChangedListener(listener: any Callback<Double, Void>) throws -> ListenerSubscription {
    let id = UUID()
    tabBarHeightListeners[id] = listener
    let remove: any Callback<(), Void> = .native { [weak self] in
      self?.tabBarHeightListeners.removeValue(forKey: id)
    }
    return ListenerSubscription(remove: remove)
  }

  private func updateTabBarHeight() {
    guard let root = tabBarController.viewIfLoaded else { return }
    let bar = tabBarController.tabBar
    // iPadOS 18 shows the tabs at the top in a regular width and hides this bar.
    var height = 0.0
    if !bar.isHidden && bar.window != nil {
      let frame = bar.convert(bar.bounds, to: root)
      height = max(0, Double(root.bounds.maxY - frame.minY))
    }
    if height == tabBarHeight { return }
    tabBarHeight = height
    let currentListeners = Array(tabBarHeightListeners.values)
    for listener in currentListeners {
      do {
        try listener.callSync(height)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }

  private func updateControllers() {
    let controllers = screens.map { $0.viewController.viewController }
    tabBarController.setViewControllers(controllers, animated: false)
    updateSelection()
  }

  private func updateSelection() {
    tabBarController.selectedIndex = Int(selectedIndex)
  }

  private func didSelect(_ controller: UIViewController) {
    // UIKit's More tab, shown past five tabs, is not one of the screens.
    guard let index = tabBarController.viewControllers?.firstIndex(of: controller) else { return }
    let currentListeners = Array(listeners.values)
    let indexValue = Double(index)
    for listener in currentListeners {
      do {
        try listener.callSync(indexValue)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }
}
