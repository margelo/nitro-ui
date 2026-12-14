internal import Foundation
internal import NitroModules
internal import NitroUIRenderer
internal import UIKit

final class HybridNavigationTabs: HybridNavigationTabsSpec {
  typealias AllowedChildrenType = any View

  let view = UIView()
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  private let tabBarController = UITabBarController()
  private let delegate = TabBarControllerDelegate()
  private lazy var scrollViewTracker = ContentScrollViewTracker(tabBarController: tabBarController)
  private var screens: [HybridNavigationScreen] = []
  private var accessory: HybridNavigationTabsAccessory?
  private var listeners: [UUID: any Callback<Double, Void>] = [:]

  var selectedIndex: Double = 0 {
    didSet { updateSelection() }
  }

  var tabBarMinimizeBehavior: TabBarMinimizeBehavior = .automatic {
    didSet { updateMinimizeBehavior() }
  }

  var supportsBottomAccessory: Bool {
    if #available(iOS 26, *) { return true }
    return false
  }

  override init() throws {
    try super.init()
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
  }

  func removeFromParent() throws {
    tabBarController.willMove(toParent: nil)
    tabBarController.view.removeFromSuperview()
    tabBarController.removeFromParent()
  }

  func appendChild(child: any HybridViewSpec) throws {
    if let accessory = child as? HybridNavigationTabsAccessory {
      setAccessory(accessory)
      return
    }
    guard let screen = child as? HybridNavigationScreen else {
      throw RuntimeError("A tab navigator only accepts navigation screens and a tabs accessory.")
    }
    screens.removeAll { $0 === screen }
    screens.append(screen)
    screen.parentReference = self
    updateControllers()
  }

  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    if child === beforeChild { return }
    if let accessory = child as? HybridNavigationTabsAccessory {
      setAccessory(accessory)
      return
    }
    guard let screen = child as? HybridNavigationScreen else {
      throw RuntimeError("A tab navigator only accepts navigation screens and a tabs accessory.")
    }
    screens.removeAll { $0 === screen }
    if beforeChild === accessory {
      // The accessory has no place among the tabs, so a screen before it is the last tab.
      screens.append(screen)
    } else {
      guard let index = screens.firstIndex(where: { $0 === beforeChild }) else {
        throw RuntimeError("The screen to insert before is not in these tabs.")
      }
      screens.insert(screen, at: index)
    }
    screen.parentReference = self
    updateControllers()
  }

  func removeChild(child: any HybridViewSpec) throws {
    child.parentReference = nil
    if let removed = accessory, removed === child {
      accessory = nil
      updateAccessory()
      return
    }
    screens.removeAll { $0 === child }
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

  private func updateMinimizeBehavior() {
    guard #available(iOS 26, *) else { return }
    switch tabBarMinimizeBehavior {
    case .automatic:
      tabBarController.tabBarMinimizeBehavior = .automatic
      scrollViewTracker.isInstalled = false
    case .never:
      tabBarController.tabBarMinimizeBehavior = .never
      scrollViewTracker.isInstalled = false
    case .onscrolldown:
      tabBarController.tabBarMinimizeBehavior = .onScrollDown
      scrollViewTracker.isInstalled = true
    case .onscrollup:
      tabBarController.tabBarMinimizeBehavior = .onScrollUp
      scrollViewTracker.isInstalled = true
    }
  }

  private func setAccessory(_ next: HybridNavigationTabsAccessory) {
    next.parentReference = self
    if next === accessory { return }
    accessory = next
    updateAccessory()
  }

  // UIKit has no bottom accessory before iOS 26, where `supportsBottomAccessory` tells the navigator not to render one.
  private func updateAccessory() {
    guard #available(iOS 26, *) else { return }
    if let accessory {
      if tabBarController.bottomAccessory?.contentView === accessory.view { return }
      tabBarController.setBottomAccessory(UITabAccessory(contentView: accessory.view), animated: false)
    } else if tabBarController.bottomAccessory != nil {
      tabBarController.setBottomAccessory(nil, animated: false)
    }
  }
}

/// Makes the vertical scroll view the user touches in the selected tab the bottom content scroll view of its
/// view controller, in place of one the app set there. The tab bar minimizes with that scroll view, and UIKit only
/// finds one that is the root view of a view controller or the first subview of it, which the scroll views of a
/// React tree are not. The recognizer observes where touches begin and never receives one.
private final class ContentScrollViewTracker: NSObject, UIGestureRecognizerDelegate {
  private let recognizer = UIGestureRecognizer()
  private unowned let tabBarController: UITabBarController

  init(tabBarController: UITabBarController) {
    self.tabBarController = tabBarController
    super.init()
    recognizer.delegate = self
    recognizer.cancelsTouchesInView = false
  }

  /// Whether the recognizer is on the tab bar controller's view. It is only while the tab bar minimizes on scroll.
  var isInstalled = false {
    didSet {
      if isInstalled == oldValue { return }
      if isInstalled {
        tabBarController.view.addGestureRecognizer(recognizer)
      } else {
        tabBarController.view.removeGestureRecognizer(recognizer)
      }
    }
  }

  func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
    guard #available(iOS 26, *), let selected = tabBarController.selectedViewController?.viewIfLoaded else { return false }
    var current = touch.view
    while let view = current {
      if let scrollView = view as? UIScrollView, Self.scrollsVertically(scrollView), scrollView.isDescendant(of: selected) {
        // Setting the same scroll view again restarts UIKit's tracking, and the bar then stays minimized on a scroll up.
        if let owner = Self.viewController(of: scrollView), owner.contentScrollView(for: .bottom) !== scrollView {
          owner.setContentScrollView(scrollView, for: .bottom)
        }
        break
      }
      current = view.superview
    }
    return false
  }

  private static func scrollsVertically(_ scrollView: UIScrollView) -> Bool {
    // A multiline text input scrolls its own text and is not the content of its screen.
    if scrollView is UITextView { return false }
    if let layout = (scrollView as? UICollectionView)?.collectionViewLayout as? UICollectionViewFlowLayout {
      return layout.scrollDirection == .vertical
    }
    return scrollView.alwaysBounceVertical || scrollView.contentSize.height > scrollView.bounds.height
  }

  private static func viewController(of view: UIView) -> UIViewController? {
    var responder = view.next
    while let current = responder {
      if let controller = current as? UIViewController { return controller }
      responder = current.next
    }
    return nil
  }
}
