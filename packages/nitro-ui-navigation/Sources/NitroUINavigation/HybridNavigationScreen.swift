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
    // Stacks prefer large titles, so each screen opts in with headerLargeTitle.
    viewController.viewController.navigationItem.largeTitleDisplayMode = .never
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
    didSet { needsHeaderAppearanceUpdate = true }
  }

  /// The tint shown while this screen is on top of a stack, or `nil` for the system color.
  private(set) var headerTint: UIColor?
  private var needsHeaderAppearanceUpdate = false

  var headerTransparent = false {
    didSet { needsHeaderAppearanceUpdate = true }
  }

  var headerLargeTitle = false {
    didSet { viewController.viewController.navigationItem.largeTitleDisplayMode = headerLargeTitle ? .always : .never }
  }

  var headerLeftItems: [NativeHeaderItem] = [] {
    didSet { needsHeaderItemsUpdate = true }
  }

  var headerRightItems: [NativeHeaderItem] = [] {
    didSet { needsHeaderItemsUpdate = true }
  }

  var onHeaderItemPress: (any Callback<String, Void>)?
  private var needsHeaderItemsUpdate = false

  var headerSearchBar: NativeHeaderSearchBar? {
    didSet { needsSearchBarUpdate = true }
  }

  var onSearchTextChange: (any Callback<String, Void>)?
  var onSearchSubmit: (any Callback<String, Void>)?
  private var search: HeaderSearchController?
  private var needsSearchBarUpdate = false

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
    if needsHeaderAppearanceUpdate {
      needsHeaderAppearanceUpdate = false
      try updateHeaderAppearance()
    }
    if needsHeaderItemsUpdate {
      needsHeaderItemsUpdate = false
      try updateHeaderItems()
    }
    if needsSearchBarUpdate {
      needsSearchBarUpdate = false
      updateSearchBar()
    }
    if needsSheetUpdate {
      needsSheetUpdate = false
      try updateSheet()
    }
    if needsTabBarIconUpdate {
      needsTabBarIconUpdate = false
      try updateTabBarIcon()
    }
  }

  private func updateHeaderAppearance() throws {
    let controller = viewController.viewController
    if let headerTintColor {
      guard let rgba = UInt32(exactly: headerTintColor) else {
        throw RuntimeError("Invalid header tint color.")
      }
      headerTint = UIColor(rgba: rgba)
    } else {
      headerTint = nil
    }
    let item = controller.navigationItem
    if headerTint == nil && !headerTransparent {
      item.standardAppearance = nil
      item.scrollEdgeAppearance = nil
      item.compactAppearance = nil
    } else {
      let appearance = UINavigationBarAppearance()
      if headerTransparent { appearance.configureWithTransparentBackground() }
      if let headerTint {
        appearance.titleTextAttributes = [.foregroundColor: headerTint]
        appearance.largeTitleTextAttributes = [.foregroundColor: headerTint]
      }
      item.standardAppearance = appearance
      // A transparent bar stays transparent when content scrolls under it.
      item.scrollEdgeAppearance = headerTransparent ? appearance : nil
      item.compactAppearance = headerTransparent ? appearance : nil
    }
    // The stack or split that shows the screen tints the back button for it.
    (parentReference as? HybridNavigationStack)?.headerTintChanged(in: controller)
    (parentReference as? HybridNavigationSplit)?.headerTintChanged(in: controller)
  }

  private func updateHeaderItems() throws {
    let item = viewController.viewController.navigationItem
    item.leftBarButtonItems = try headerLeftItems.map(barButtonItem)
    // UIKit lists trailing items from the edge inward.
    item.rightBarButtonItems = try headerRightItems.reversed().map(barButtonItem)
  }

  private func barButtonItem(_ item: NativeHeaderItem) throws -> UIBarButtonItem {
    let image = try headerImage(sfSymbol: item.sfSymbol, image: item.image)
    let title = image == nil ? item.label : nil
    let button: UIBarButtonItem
    if let actions = item.menu {
      button = UIBarButtonItem(title: title, image: image, primaryAction: nil, menu: UIMenu(children: try actions.map(menuAction)))
    } else {
      let id = item.id
      let action = UIAction { [weak self] _ in self?.headerItemPressed(id) }
      button = UIBarButtonItem(title: title, image: image, primaryAction: action, menu: nil)
    }
    button.accessibilityLabel = item.label
    button.isEnabled = !item.disabled
    if item.prominent, #available(iOS 26, *) {
      button.style = .prominent
    }
    return button
  }

  private func menuAction(_ action: NativeHeaderMenuAction) throws -> UIAction {
    var attributes: UIMenuElement.Attributes = []
    if action.destructive { attributes.insert(.destructive) }
    if action.disabled { attributes.insert(.disabled) }
    let image = try headerImage(sfSymbol: action.sfSymbol, image: action.image)
    let id = action.id
    return UIAction(title: action.label, image: image, attributes: attributes, state: action.checked ? .on : .off) { [weak self] _ in
      self?.headerItemPressed(id)
    }
  }

  private func headerImage(sfSymbol: String?, image: (any HybridImageSpec)?) throws -> UIImage? {
    guard let sfSymbol else { return image?.uiImage }
    guard let symbol = UIImage(systemName: sfSymbol) else {
      throw RuntimeError("No SF Symbol named \"\(sfSymbol)\" found.")
    }
    return symbol
  }

  private func headerItemPressed(_ id: String) {
    call(onHeaderItemPress, with: id)
  }

  private func updateSearchBar() {
    let controller = viewController.viewController
    guard let options = headerSearchBar else {
      controller.navigationItem.searchController = nil
      search = nil
      return
    }
    let search = self.search ?? HeaderSearchController(
      onTextChange: { [weak self] text in self?.call(self?.onSearchTextChange, with: text) },
      onSubmit: { [weak self] text in self?.call(self?.onSearchSubmit, with: text) }
    )
    self.search = search
    search.controller.searchBar.placeholder = options.placeholder
    controller.navigationItem.searchController = search.controller
    controller.navigationItem.hidesSearchBarWhenScrolling = options.hidesWhenScrolling
    // Keeps the active search field inside this screen instead of covering the whole stack.
    controller.definesPresentationContext = true
  }

  private func call(_ callback: (any Callback<String, Void>)?, with value: String) {
    do {
      try callback?.callSync(value)
    } catch {
      UIErrorHandler.report(error)
    }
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
