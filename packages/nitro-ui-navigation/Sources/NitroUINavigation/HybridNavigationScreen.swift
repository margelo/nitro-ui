internal import NitroModules
internal import NitroUIRenderer
internal import UIKit

final class HybridNavigationScreen: HybridNavigationScreenSpec {
  typealias AllowedChildrenType = any View

  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
  let viewController: any HybridViewControllerSpec
  var view: UIView { return viewController.viewController.view }

  override init() throws {
    viewController = try HybridViewController()
    try super.init()
    view.backgroundColor = .systemBackground
  }

  var onAndroidBackPress: (any Callback<(), Void>)? {
    get { nil }
    set {}
  }

  var headerShown = true {
    didSet {
      let controller = viewController.viewController
      guard let stack = controller.navigationController, stack.topViewController === controller else { return }
      stack.setNavigationBarHidden(!headerShown, animated: false)
      if stack.transitionCoordinator == nil, let delegate = stack.delegate as? NavigationControllerDelegate {
        delegate.updatePopGestures(in: stack)
      }
    }
  }

  var presentation: ScreenPresentation = .card

  var title: String? {
    get { return viewController.viewController.title }
    set { viewController.viewController.title = newValue }
  }

  var headerTintColor: Double? {
    didSet { needsHeaderTintUpdate = true }
  }

  /// The tint shown while this screen is on top of a stack, or `nil` for the system color.
  private(set) var headerTint: UIColor?
  private var needsHeaderTintUpdate = false

  var sharedElementId: String? {
    didSet {
      if #available(iOS 18, *), sharedElementId != oldValue {
        updatePreferredTransition()
      }
    }
  }

  var tabBarImage: TabBarImage? {
    didSet { needsTabBarIconUpdate = true }
  }

  var tabBarSFSymbol: String? {
    didSet { needsTabBarIconUpdate = true }
  }

  private var needsTabBarIconUpdate = false

  var tabBarBadge: String? {
    get { return viewController.viewController.tabBarItem.badgeValue }
    set { viewController.viewController.tabBarItem.badgeValue = newValue }
  }

  func afterUpdate() throws {
    if needsHeaderTintUpdate {
      needsHeaderTintUpdate = false
      try updateHeaderTint()
    }
    if needsTabBarIconUpdate {
      needsTabBarIconUpdate = false
      try updateTabBarIcon()
    }
  }

  private func updateHeaderTint() throws {
    let controller = viewController.viewController
    if let headerTintColor {
      guard let rgba = UInt32(exactly: headerTintColor) else {
        throw RuntimeError("Invalid header tint color.")
      }
      let color = UIColor(rgba: rgba)
      let appearance = UINavigationBarAppearance()
      appearance.titleTextAttributes = [.foregroundColor: color]
      appearance.largeTitleTextAttributes = [.foregroundColor: color]
      headerTint = color
      controller.navigationItem.standardAppearance = appearance
    } else {
      headerTint = nil
      controller.navigationItem.standardAppearance = nil
    }
    // The stack tints the back button for the screen on top.
    (parentReference as? HybridNavigationStack)?.headerTintChanged(in: controller)
  }

  private func updateTabBarIcon() throws {
    let item: UITabBarItem = viewController.viewController.tabBarItem
    if let symbol = tabBarSFSymbol {
      guard let image = UIImage(systemName: symbol) else {
        throw RuntimeError("No SF Symbol named \"\(symbol)\" found.")
      }
      item.image = image
      return
    }
    switch tabBarImage {
    case .first(let image):
      item.image = image.uiImage
    case .second(let loader):
      try loadTabBarIcon(from: loader, into: item)
    case nil:
      item.image = nil
    }
  }

  private func loadTabBarIcon(from loader: any HybridImageLoaderSpec, into item: UITabBarItem) throws {
    let promise = try loader.loadImage()
    Task { @MainActor [weak self] in
      do {
        let image = try await promise.await()
        guard let self, self.isTabBarIcon(loader) else { return }
        item.image = image.uiImage
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }

  // The icon can change while an earlier one is still loading, and that load must not replace it.
  private func isTabBarIcon(_ loader: any HybridImageLoaderSpec) -> Bool {
    guard tabBarSFSymbol == nil else { return false }
    switch tabBarImage {
    case .second(let current):
      return current === loader
    case .first, nil:
      return false
    }
  }

  @available(iOS 18, *)
  private func updatePreferredTransition() {
    let controller = viewController.viewController
    guard let id = sharedElementId else {
      controller.preferredTransition = nil
      return
    }

    let options = UIViewController.Transition.ZoomOptions()
    options.alignmentRectProvider = { context in
      guard let root = context.zoomedViewController.viewIfLoaded else { return nil }
      guard let target = NavigationSharedElementView.findElement(in: root, id: id) else { return nil }
      return target.convert(target.bounds, to: root)
    }
    controller.preferredTransition = .zoom(options: options) { context in
      guard let root = context.sourceViewController.viewIfLoaded else { return nil }
      return NavigationSharedElementView.findElement(in: root, id: id)
    }
  }

  func setFrame(frame: Frame) throws {
    // UIKit positions the screen root during transitions. The layout engine positions its children.
  }
}
