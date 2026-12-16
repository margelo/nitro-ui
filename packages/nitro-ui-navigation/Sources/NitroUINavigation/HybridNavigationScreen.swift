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

  var tabBarBadge: String? {
    get { return viewController.viewController.tabBarItem.badgeValue }
    set { viewController.viewController.tabBarItem.badgeValue = newValue }
  }

  /// Read when the stack presents the screen.
  var modalPresentationStyle: ModalPresentationStyle?

  var sheetPresentationController: SheetPresentationControllerOptions? {
    didSet {
      needsSheetUpdate = true
      // Setting the height again would move a sheet the user dragged, so it's only set when it changes.
      if sheetPresentationController?.selectedDetentIdentifier != oldValue?.selectedDetentIdentifier {
        needsSelectedDetentUpdate = true
      }
    }
  }

  var bottomSheetBehavior: BottomSheetBehaviorOptions? {
    get { nil }
    set {}
  }

  var sheetGrabberVisible: Bool? {
    didSet { needsSheetUpdate = true }
  }

  var sheetCornerRadius: Double? {
    didSet { needsSheetUpdate = true }
  }

  var sheetExpandsWhenScrolledToEdge: Bool? {
    didSet { needsSheetUpdate = true }
  }

  private var selectedDetentListeners: [UUID: any Callback<String?, Void>] = [:]

  func addOnSelectedDetentIdentifierChangedListener(listener: any Callback<String?, Void>) throws -> ListenerSubscription {
    let id = UUID()
    selectedDetentListeners[id] = listener
    let remove: any Callback<(), Void> = .native { [weak self] in
      self?.selectedDetentListeners.removeValue(forKey: id)
    }
    return ListenerSubscription(remove: remove)
  }

  // Android only. iOS never calls this listener.
  func addOnBottomSheetStateChangedListener(listener: any Callback<BottomSheetState, Void>) throws -> ListenerSubscription {
    let remove: any Callback<(), Void> = .native {}
    return ListenerSubscription(remove: remove)
  }

  func notifySelectedDetentIdentifierChanged(_ identifier: UISheetPresentationController.Detent.Identifier?) {
    let name = identifier.map(detentName)
    for listener in Array(selectedDetentListeners.values) {
      do {
        try listener.callSync(name)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }

  private var needsSheetUpdate = false
  private var needsSelectedDetentUpdate = false

  func afterUpdate() throws {
    if needsHeaderTintUpdate {
      needsHeaderTintUpdate = false
      try updateHeaderTint()
    }
    if needsSheetUpdate {
      needsSheetUpdate = false
      updateSheet()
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
    // The stack or split that shows the screen tints the back button for it.
    (parentReference as? HybridNavigationStack)?.headerTintChanged(in: controller)
    (parentReference as? HybridNavigationSplit)?.headerTintChanged(in: controller)
  }

  private func updateSheet() {
    // A sheet that's already open picks up the change here. One that isn't gets it when the stack opens it.
    // Only page and form sheets have a sheet controller.
    guard presentation == .modal, let sheet = viewController.viewController.navigationController?.sheetPresentationController else { return }
    sheet.animateChanges {
      applySheetOptions(to: sheet)
      if needsSelectedDetentUpdate { selectDetent(in: sheet) }
    }
  }

  /// Sets the sheet's heights, dimming, grabber, corners and scrolling.
  func applySheetOptions(to sheet: UISheetPresentationController) {
    let options = sheetPresentationController
    sheet.detents = options?.detents?.map(makeDetent) ?? [.large()]
    sheet.largestUndimmedDetentIdentifier = options?.largestUndimmedDetentIdentifier.map(detentIdentifier)
    sheet.prefersGrabberVisible = sheetGrabberVisible ?? false
    sheet.preferredCornerRadius = sheetCornerRadius.map { CGFloat($0) }
    sheet.prefersScrollingExpandsWhenScrolledToEdge = sheetExpandsWhenScrolledToEdge ?? true
  }

  /// Moves the sheet to its selected height, or the smallest when none is selected.
  func selectDetent(in sheet: UISheetPresentationController) {
    needsSelectedDetentUpdate = false
    sheet.selectedDetentIdentifier = sheetPresentationController?.selectedDetentIdentifier.map(detentIdentifier)
  }

  /// The system heights' identifiers are `com.apple.UIKit.medium` and `com.apple.UIKit.large`, so `medium` and `large` are turned into those.
  private func detentIdentifier(_ identifier: String) -> UISheetPresentationController.Detent.Identifier {
    switch identifier {
    case "medium": return .medium
    case "large": return .large
    default: return UISheetPresentationController.Detent.Identifier(identifier)
    }
  }

  /// Turns the system heights' identifiers back into `medium` and `large`, so JS gets the names it set.
  private func detentName(_ identifier: UISheetPresentationController.Detent.Identifier) -> String {
    switch identifier {
    case .medium: return "medium"
    case .large: return "large"
    default: return identifier.rawValue
    }
  }

  private func makeDetent(_ detent: SheetDetent) -> UISheetPresentationController.Detent {
    switch detent {
    case .first(.medium):
      return .medium()
    case .first(.large):
      return .large()
    case .second(let custom):
      return .custom(identifier: custom.identifier.map { UISheetPresentationController.Detent.Identifier($0) }) { context in
        do {
          let height = try custom.resolver.callSync(SheetDetentResolutionContext(maximumDetentValue: context.maximumDetentValue))
          return height.map { CGFloat($0) }
        } catch {
          UIErrorHandler.report(error)
          return nil
        }
      }
    }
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

extension ModalPresentationStyle {
  var uiStyle: UIModalPresentationStyle {
    switch self {
    case .automatic: return .automatic
    case .pagesheet: return .pageSheet
    case .formsheet: return .formSheet
    case .fullscreen: return .fullScreen
    case .overfullscreen: return .overFullScreen
    }
  }
}
