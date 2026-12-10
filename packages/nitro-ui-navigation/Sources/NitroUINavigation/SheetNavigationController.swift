internal import UIKit

/// Holds a modal screen while a stack presents it as a sheet.
///
/// On a Mac a sheet can't be swiped down, so there it gets a Close button and closes with Escape, as Mac sheets do.
final class SheetNavigationController: UINavigationController {
  /// Called when the user asks to close the sheet with its Close button or Escape.
  var onClose: (() -> Void)?

  #if targetEnvironment(macCatalyst)
  private lazy var closeButton = UIBarButtonItem(systemItem: .close, primaryAction: UIAction { [weak self] _ in self?.onClose?() })

  // The screen and any stack inside it are in place by now, which they aren't yet when the view loads.
  override func viewWillAppear(_ animated: Bool) {
    super.viewWillAppear(animated)
    guard let host = closeButtonHost(), host.navigationItem.leftBarButtonItem == nil else { return }
    host.navigationItem.leftBarButtonItem = closeButton
  }

  /// The first screen of the header the sheet shows: its own, or, when it hides that, the one of a stack inside the screen.
  private func closeButtonHost() -> UIViewController? {
    guard let root = viewControllers.first else { return nil }
    if !isNavigationBarHidden { return root }
    for case let stack as UINavigationController in root.children where !stack.isNavigationBarHidden {
      return stack.viewControllers.first
    }
    return nil
  }

  override var keyCommands: [UIKeyCommand]? {
    let close = UIKeyCommand(input: UIKeyCommand.inputEscape, modifierFlags: [], action: #selector(closeFromKeyboard))
    return (super.keyCommands ?? []) + [close]
  }

  override var canBecomeFirstResponder: Bool { true }

  override func viewDidAppear(_ animated: Bool) {
    super.viewDidAppear(animated)
    takeKeyboardFocus()
  }

  /// Key commands only reach a controller on the first responder's chain, so the sheet becomes first responder
  /// unless something in it, such as a focused text input, already is.
  func takeKeyboardFocus() {
    guard viewIfLoaded?.window != nil, !Self.containsFirstResponder(view) else { return }
    becomeFirstResponder()
  }

  private static func containsFirstResponder(_ view: UIView) -> Bool {
    if view.isFirstResponder { return true }
    return view.subviews.contains { containsFirstResponder($0) }
  }

  @objc private func closeFromKeyboard() {
    onClose?()
  }
  #else
  func takeKeyboardFocus() {}
  #endif
}
