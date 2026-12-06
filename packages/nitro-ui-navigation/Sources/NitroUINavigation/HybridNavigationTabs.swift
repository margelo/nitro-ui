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

  private let tabBarController = UITabBarController()
  private let delegate = TabBarControllerDelegate()
  private var originalAppearance = UITabBarAppearance()
  private var originalScrollEdgeAppearance: UITabBarAppearance?
  private var screens: [HybridNavigationScreen] = []
  private var listeners: [UUID: any Callback<Double, Void>] = [:]

  var selectedIndex: Double = 0 {
    didSet { updateSelection() }
  }

  var colors: TabBarColors? {
    didSet { updateColors() }
  }

  private func updateColors() {
    func color(_ value: Double?) -> UIColor? {
      guard let value, let rgba = UInt32(exactly: value) else { return nil }
      return UIColor(rgba: rgba)
    }
    let active = color(colors?.activeTint)
    let inactive = color(colors?.inactiveTint)
    let background = color(colors?.background)
    func appearance(_ original: UITabBarAppearance) -> UITabBarAppearance {
      let appearance = UITabBarAppearance(barAppearance: original)
      if let background { appearance.backgroundColor = background }
      for item in [appearance.stackedLayoutAppearance, appearance.inlineLayoutAppearance, appearance.compactInlineLayoutAppearance] {
        if let inactive {
          item.normal.iconColor = inactive
          var attributes = item.normal.titleTextAttributes
          attributes[.foregroundColor] = inactive
          item.normal.titleTextAttributes = attributes
        }
        if let active {
          item.selected.iconColor = active
          var attributes = item.selected.titleTextAttributes
          attributes[.foregroundColor] = active
          item.selected.titleTextAttributes = attributes
        }
      }
      return appearance
    }
    let bar = tabBarController.tabBar
    bar.tintColor = active
    bar.unselectedItemTintColor = inactive
    if background != nil || active != nil || inactive != nil {
      bar.standardAppearance = appearance(originalAppearance)
      if let originalScrollEdgeAppearance {
        bar.scrollEdgeAppearance = appearance(originalScrollEdgeAppearance)
      } else if background != nil {
        bar.scrollEdgeAppearance = appearance(originalAppearance)
      } else {
        bar.scrollEdgeAppearance = nil
      }
    } else {
      bar.standardAppearance = originalAppearance
      bar.scrollEdgeAppearance = originalScrollEdgeAppearance
    }
  }

  override init() throws {
    try super.init()
    originalAppearance = tabBarController.tabBar.standardAppearance
    originalScrollEdgeAppearance = tabBarController.tabBar.scrollEdgeAppearance
    tabBarController.delegate = delegate
    delegate.onDidSelect = { [weak self] controller in self?.didSelect(controller) }
  }

  func attachTo(parent: any HybridViewControllerSpec) throws {
    let parentController = parent.viewController
    parentController.addChild(tabBarController)
    tabBarController.view.frame = view.bounds
    tabBarController.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.addSubview(tabBarController.view)
    tabBarController.didMove(toParent: parentController)
    updateColors()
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

  private func updateControllers() {
    let controllers = screens.map { $0.viewController.viewController }
    tabBarController.setViewControllers(controllers, animated: false)
    updateColors()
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
