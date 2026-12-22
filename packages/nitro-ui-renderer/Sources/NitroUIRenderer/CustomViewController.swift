internal import NitroModules
internal import UIKit

final class CustomViewController: UIViewController {
  private var onKeyPressedListeners: [UIKeyCommand: () -> Void] = [:]
  private let safeAreaInsetsListeners = SafeAreaInsetsListeners()
  private let sizeListeners = SizeListeners()
  private var keyboardObserver: KeyboardInsets?

  var keyboard: KeyboardInsets {
    if let keyboardObserver { return keyboardObserver }
    let observer = KeyboardInsets(root: view)
    keyboardObserver = observer
    return observer
  }

  private var previousSize: CGSize?
  private var publishedSafeAreaInsets: UIEdgeInsets?
  private var publishedHeader: CollapsibleHeader?

  var safeAreaInsetsForReact: EdgeInsets {
    EdgeInsets(publishedSafeAreaInsets ?? view.safeAreaInsets)
  }

  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    keyboardObserver?.emit()
    emitSizeIfChanged()
    // After the listeners, whose React updates lay the tree out themselves.
    LayoutRequests.shared.runFromLayout()
  }

  private func emitSizeIfChanged() {
    let nativeSize = view.bounds.size
    guard previousSize != nativeSize else { return }
    previousSize = nativeSize
    let width = Double(nativeSize.width)
    let height = Double(nativeSize.height)
    let size = Size(width: width, height: height)
    sizeListeners.emit(size)
  }

  func addOnSizeChangedListener(_ listener: @escaping (Size) -> Void) -> ListenerSubscription {
    return sizeListeners.add(listener)
  }

  override func viewSafeAreaInsetsDidChange() {
    super.viewSafeAreaInsetsDidChange()
    let insets = view.safeAreaInsets
    let header = CollapsibleHeader(self)
    guard publishedSafeAreaInsets != insets else {
      publishedHeader = header
      return
    }
    if let previous = publishedSafeAreaInsets, let header, header == publishedHeader, transitionCoordinator == nil,
      previous.left == insets.left, previous.right == insets.right, previous.bottom == insets.bottom {
      // Only scrolling changed the top inset, by collapsing or expanding the large title or search bar.
      // UIKit applies it through the content scroll view's adjustedContentInset. Publishing it would
      // also change React layout, so the content size and scroll position would jump.
      return
    }
    publishedSafeAreaInsets = insets
    publishedHeader = header
    safeAreaInsetsListeners.emit(EdgeInsets(insets))
  }

  func addOnSafeAreaInsetsChangedListener(_ listener: @escaping (EdgeInsets) -> Void) -> ListenerSubscription {
    return safeAreaInsetsListeners.add(listener)
  }

  func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: @escaping () -> Void) -> ListenerSubscription {
    let modifierFlags = modifiers.toUIKeyModifierFlags()
    let command = UIKeyCommand(input: key,
                              modifierFlags: modifierFlags,
                              action: #selector(handleKeyCommand(_:)))
    onKeyPressedListeners[command] = onPress
    addKeyCommand(command)
    return ListenerSubscription(remove: .native {
      self.removeKeyCommand(command)
      self.onKeyPressedListeners.removeValue(forKey: command)
    })
  }

  @objc private func handleKeyCommand(_ command: UIKeyCommand) {
    guard let listener = onKeyPressedListeners[command] else { return }
    listener()
  }
}

/// The header configuration of a navigation bar that collapses while its content scroll view scrolls.
/// A top inset change without a change here comes from that scrolling.
private struct CollapsibleHeader: Equatable {
  let size: CGSize
  let statusBarHeight: CGFloat?
  let largeTitleDisplayMode: UINavigationItem.LargeTitleDisplayMode
  let searchController: ObjectIdentifier?
  let hasPrompt: Bool
  let contentSizeCategory: UIContentSizeCategory

  init?(_ controller: UIViewController) {
    guard let navigation = controller.navigationController, navigation.topViewController === controller,
      !navigation.isNavigationBarHidden, let window = controller.view.window else { return nil }
    let item = controller.navigationItem
    let largeTitle = navigation.navigationBar.prefersLargeTitles && item.largeTitleDisplayMode != .never
    guard largeTitle || item.searchController != nil else { return nil }
    size = controller.view.bounds.size
    statusBarHeight = window.windowScene?.statusBarManager?.statusBarFrame.height
    largeTitleDisplayMode = item.largeTitleDisplayMode
    searchController = item.searchController.map(ObjectIdentifier.init)
    hasPrompt = item.prompt != nil
    contentSizeCategory = controller.traitCollection.preferredContentSizeCategory
  }
}
