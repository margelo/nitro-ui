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
  private var pendingSafeAreaInsets: DispatchWorkItem?

  isolated deinit { pendingSafeAreaInsets?.cancel() }

  var safeAreaInsetsForReact: EdgeInsets {
    EdgeInsets(publishedSafeAreaInsets ?? view.safeAreaInsets)
  }

  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    keyboardObserver?.emit()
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
    pendingSafeAreaInsets?.cancel()
    pendingSafeAreaInsets = nil
    let insets = view.safeAreaInsets
    guard publishedSafeAreaInsets != insets else { return }
    if let previous = publishedSafeAreaInsets,
      previous.left == insets.left, previous.right == insets.right, previous.bottom == insets.bottom,
      let navigation = navigationController, navigation.topViewController === self,
      !navigation.isNavigationBarHidden, view.window != nil, transitionCoordinator == nil,
      (navigation.navigationBar.prefersLargeTitles && navigationItem.largeTitleDisplayMode != .never
        || navigationItem.searchController != nil) {
      // UIKit updates scroll geometry itself; React only needs the settled header inset.
      let work = DispatchWorkItem { [weak self] in self?.publishSafeAreaInsets() }
      pendingSafeAreaInsets = work
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.1, execute: work)
    } else {
      publishSafeAreaInsets()
    }
  }

  private func publishSafeAreaInsets() {
    pendingSafeAreaInsets = nil
    let insets = view.safeAreaInsets
    guard publishedSafeAreaInsets != insets else { return }
    publishedSafeAreaInsets = insets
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
