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

  weak var initialLayoutWindow: SplashScreenWindow?
  private var previousSize: CGSize?

  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    keyboardObserver?.emit()
    let nativeSize = view.bounds.size
    if previousSize != nativeSize {
      previousSize = nativeSize
      let width = Double(nativeSize.width)
      let height = Double(nativeSize.height)
      let size = Size(width: width, height: height)
      sizeListeners.emit(size)
    }
    if let window = initialLayoutWindow, view.window === window {
      initialLayoutWindow = nil
      window.mountInitialRoot()
    }
  }

  func addOnSizeChangedListener(_ listener: @escaping (Size) -> Void) -> ListenerSubscription {
    return sizeListeners.add(listener)
  }

  override func viewSafeAreaInsetsDidChange() {
    super.viewSafeAreaInsetsDidChange()
    let insets = view.safeAreaInsets
    let edgeInsets = EdgeInsets(insets)
    safeAreaInsetsListeners.emit(edgeInsets)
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
