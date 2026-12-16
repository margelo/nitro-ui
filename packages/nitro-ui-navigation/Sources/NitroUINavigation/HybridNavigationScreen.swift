internal import NitroModules
internal import NitroUIRenderer
internal import UIKit

final class HybridNavigationScreen: HybridNavigationScreenSpec {
  typealias AllowedChildrenType = any View

  let layoutNode = LayoutNode()
  weak var parentReference: (any HybridViewSpec)?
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

  var androidBackTransition: (any Callback<AndroidBackTransitionInput, AndroidBackTransitionFrame>)? {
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

  var tabBarSelectedImage: TabBarImage? {
    didSet { needsTabBarSelectedIconUpdate = true }
  }

  var tabBarSelectedSFSymbol: String? {
    didSet { needsTabBarSelectedIconUpdate = true }
  }

  private var needsTabBarSelectedIconUpdate = false

  var tabBarBadge: String? {
    get { return viewController.viewController.tabBarItem.badgeValue }
    set { viewController.viewController.tabBarItem.badgeValue = newValue }
  }

  var tabBarButtonTestID: String? {
    get { return viewController.viewController.tabBarItem.accessibilityIdentifier }
    set { viewController.viewController.tabBarItem.accessibilityIdentifier = newValue }
  }

  var sheetAllowedDetents: [Double]? {
    didSet { needsSheetUpdate = true }
  }

  var sheetInitialDetentIndex: Double? {
    didSet { needsSheetUpdate = true }
  }

  var sheetGrabberVisible: Bool? {
    didSet { needsSheetUpdate = true }
  }

  var sheetCornerRadius: Double? {
    didSet { needsSheetUpdate = true }
  }

  private var needsSheetUpdate = false

  func afterUpdate() throws {
    if needsHeaderTintUpdate {
      needsHeaderTintUpdate = false
      try updateHeaderTint()
    }
    if needsSheetUpdate {
      needsSheetUpdate = false
      try updateSheet()
    }
    if needsTabBarIconUpdate {
      needsTabBarIconUpdate = false
      try updateTabBarIcon(.unselected)
    }
    if needsTabBarSelectedIconUpdate {
      needsTabBarSelectedIconUpdate = false
      try updateTabBarIcon(.selected)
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
    // The stack or split that shows the screen tints the back button for it.
    (parentReference as? HybridNavigationStack)?.headerTintChanged(in: controller)
    (parentReference as? HybridNavigationSplit)?.headerTintChanged(in: controller)
  }

  /// The sheet's heights, where an empty list means the system's default, like no list.
  private var sheetDetents: [Double]? {
    guard let detents = sheetAllowedDetents, detents.isEmpty == false else { return nil }
    return detents
  }

  private func updateSheet() throws {
    let detents = sheetDetents ?? [1]
    if detents != detents.sorted() {
      throw RuntimeError("sheetAllowedDetents must go from lowest to highest.")
    }
    if detents.contains(where: { $0 <= 0 || $0 > 1 }) {
      throw RuntimeError("sheetAllowedDetents heights must be above 0 and at most 1.")
    }
    if let index = sheetInitialDetentIndex, index != -1, detents.indices.contains(Int(index)) == false {
      throw RuntimeError("sheetInitialDetentIndex \(Int(index)) is out of range for \(detents.count) sheet heights.")
    }
    // A sheet that's already open picks up the change here. One that isn't gets it when the stack opens it.
    guard presentation == .modal, let sheet = viewController.viewController.navigationController?.sheetPresentationController else { return }
    sheet.animateChanges { applySheetOptions(to: sheet) }
  }

  /// Sets the sheet's heights, grabber and corners.
  func applySheetOptions(to sheet: UISheetPresentationController) {
    if let fractions = sheetDetents {
      var detents: [UISheetPresentationController.Detent] = []
      for (index, fraction) in fractions.enumerated() {
        detents.append(.custom(identifier: detentIdentifier(index)) { context in context.maximumDetentValue * fraction })
      }
      sheet.detents = detents
    } else {
      sheet.detents = [.large()]
    }
    sheet.prefersGrabberVisible = sheetGrabberVisible ?? false
    sheet.preferredCornerRadius = sheetCornerRadius.map { CGFloat($0) }
  }

  /// The height the sheet opens at.
  func initialSheetDetent() -> UISheetPresentationController.Detent.Identifier? {
    guard let fractions = sheetDetents else { return nil }
    let index = Int(sheetInitialDetentIndex ?? 0)
    return detentIdentifier(index == -1 ? fractions.count - 1 : index)
  }

  private func detentIdentifier(_ index: Int) -> UISheetPresentationController.Detent.Identifier {
    return UISheetPresentationController.Detent.Identifier("\(index)")
  }

  /// The two images of a tab bar item. UIKit shows the unselected one for both until a selected one is set.
  private enum TabBarIconState {
    case unselected
    case selected
  }

  private func tabBarSFSymbol(for state: TabBarIconState) -> String? {
    switch state {
    case .unselected:
      return tabBarSFSymbol
    case .selected:
      return tabBarSelectedSFSymbol
    }
  }

  private func tabBarImage(for state: TabBarIconState) -> TabBarImage? {
    switch state {
    case .unselected:
      return tabBarImage
    case .selected:
      return tabBarSelectedImage
    }
  }

  private func setTabBarIcon(_ image: UIImage?, for state: TabBarIconState) {
    let item: UITabBarItem = viewController.viewController.tabBarItem
    switch state {
    case .unselected:
      item.image = image
    case .selected:
      item.selectedImage = image
    }
  }

  private func updateTabBarIcon(_ state: TabBarIconState) throws {
    if let symbol = tabBarSFSymbol(for: state) {
      guard let image = UIImage(systemName: symbol) else {
        throw RuntimeError("No SF Symbol named \"\(symbol)\" found.")
      }
      setTabBarIcon(image, for: state)
      return
    }
    switch tabBarImage(for: state) {
    case .first(let image):
      setTabBarIcon(image.uiImage, for: state)
    case .second(let loader):
      try loadTabBarIcon(from: loader, for: state)
    case nil:
      setTabBarIcon(nil, for: state)
    }
  }

  private func loadTabBarIcon(from loader: any HybridImageLoaderSpec, for state: TabBarIconState) throws {
    let promise = try loader.loadImage()
    Task { @MainActor [weak self] in
      do {
        let image = try await promise.await()
        guard let self, self.isTabBarIcon(loader, for: state) else { return }
        self.setTabBarIcon(image.uiImage, for: state)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }

  // The icon can change while an earlier one is still loading, and that load must not replace it.
  private func isTabBarIcon(_ loader: any HybridImageLoaderSpec, for state: TabBarIconState) -> Bool {
    guard tabBarSFSymbol(for: state) == nil else { return false }
    switch tabBarImage(for: state) {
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
