internal import Foundation
internal import NitroModules
internal import NitroModulesCxx
internal import NitroUIErrorReporting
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
  // UIKit reports a tab chosen here in code the same way as a tapped one.
  private var isSelectingInCode = false

  var selectedIndex: Double = 0 {
    didSet { updateSelection() }
  }

  var tabBarActiveTintColor: Double? {
    didSet { needsColorsUpdate = true }
  }

  var tabBarInactiveTintColor: Double? {
    didSet { needsColorsUpdate = true }
  }

  var tabBarBackgroundColor: Double? {
    didSet { needsColorsUpdate = true }
  }

  var tabBarActiveIndicatorColor: Double?

  private var needsColorsUpdate = false

  func afterUpdate() throws {
    if needsColorsUpdate {
      needsColorsUpdate = false
      try updateColors()
    }
  }

  private func updateColors() throws {
    let active = try color(tabBarActiveTintColor)
    let inactive = try color(tabBarInactiveTintColor)
    let background = try color(tabBarBackgroundColor)
    let bar = tabBarController.tabBar
    tabBarController.view.tintColor = active
    if background != nil || active != nil || inactive != nil {
      bar.standardAppearance = appearance(originalAppearance, active: active, inactive: inactive, background: background)
      if let originalScrollEdgeAppearance {
        bar.scrollEdgeAppearance = appearance(originalScrollEdgeAppearance, active: active, inactive: inactive, background: background)
      } else if background != nil {
        bar.scrollEdgeAppearance = appearance(originalAppearance, active: active, inactive: inactive, background: background)
      } else {
        bar.scrollEdgeAppearance = nil
      }
    } else {
      bar.standardAppearance = originalAppearance
      bar.scrollEdgeAppearance = originalScrollEdgeAppearance
    }
  }

  private func color(_ value: Double?) throws -> UIColor? {
    guard let value else { return nil }
    return try UIColor(rgba: value)
  }

  private func appearance(_ original: UITabBarAppearance, active: UIColor?, inactive: UIColor?, background: UIColor?) -> UITabBarAppearance {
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
    try updateColors()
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
    try updateControllers()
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
    try updateControllers()
  }

  func removeChild(child: any HybridViewSpec) throws {
    screens.removeAll { $0 === child }
    child.parentReference = nil
    try updateControllers()
  }

  func addOnTabSelectedListener(listener: any Callback<Double, Void>) throws -> ListenerSubscription {
    let id = UUID()
    listeners[id] = listener
    let remove: any Callback<(), Void> = .native { [weak self] in
      self?.listeners.removeValue(forKey: id)
    }
    return ListenerSubscription(remove: remove)
  }

  /// Rebuilds the tabs after a screen's tab role changes.
  func tabBarRoleChanged() throws {
    try updateControllers()
  }

  private func updateControllers() throws {
    // A search tab and the prominent tab are `UITab`s, which only the controller's `tabs` list holds.
    if #available(iOS 26, *) {
      let tabs = try screens.map(tab(for:))
      isSelectingInCode = true
      tabBarController.tabs = tabs
      isSelectingInCode = false
      if #available(iOS 27, *) {
        tabBarController.prominentTabIdentifier = screens.firstIndex { $0.tabBarRole == .prominent }.map { tabs[$0].identifier }
      }
    } else {
      let controllers = screens.map { $0.viewController.viewController }
      tabBarController.setViewControllers(controllers, animated: false)
    }
    try updateColors()
    updateSelection()
  }

  /// The tab that shows the screen. UIKit links a tab to its controller once the tabs are set.
  @available(iOS 26, *)
  private func tab(for screen: HybridNavigationScreen) throws -> UITab {
    let controller = screen.viewController.viewController
    let search = screen.tabBarRole == .search
    if let tab = controller.tab {
      // UIKit doesn't let two tabs show the same controller, so the first tab stays and keeps its kind.
      guard (tab is UISearchTab) == search else {
        throw RuntimeError("tabBarRole can't change to or from 'search' once the tab is shown.")
      }
      return tab
    }
    let tab: UITab
    if search {
      tab = UISearchTab { _ in controller }
    } else {
      tab = UITab(title: "", image: nil, identifier: UUID().uuidString) { _ in controller }
    }
    updateTab(tab, in: controller)
    return tab
  }

  /// Copies the controller's title, icon and badge to its tab. The tab replaces them when UIKit links it, and ignores later title changes.
  func tabBarItemChanged(in controller: UIViewController) {
    guard #available(iOS 26, *), let tab = controller.tab else { return }
    updateTab(tab, in: controller)
  }

  @available(iOS 26, *)
  private func updateTab(_ tab: UITab, in controller: UIViewController) {
    let item: UITabBarItem = controller.tabBarItem
    tab.title = controller.title ?? ""
    // A search tab starts with the system's search image, so it keeps it when the screen sets none.
    if tab is UISearchTab {
      if let image = item.image { tab.image = image }
    } else {
      tab.image = item.image
    }
    tab.badgeValue = item.badgeValue
  }

  private func updateSelection() {
    isSelectingInCode = true
    tabBarController.selectedIndex = Int(selectedIndex)
    isSelectingInCode = false
  }

  private func didSelect(_ controller: UIViewController) {
    guard !isSelectingInCode else { return }
    // UIKit's More tab, shown past five tabs, is not one of the screens.
    guard let index = screens.firstIndex(where: { $0.viewController.viewController === controller }) else { return }
    let currentListeners = Array(listeners.values)
    let indexValue = Double(index)
    for listener in currentListeners {
      do {
        try listener.callSync(indexValue)
      } catch {
        UncaughtErrorReporter.report(.uiCallback, error)
      }
    }
  }
}
