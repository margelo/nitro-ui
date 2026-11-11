#if DEBUG
import UIKit

final class DevWindow: UIWindow {
  override var canBecomeFirstResponder: Bool { true }

  override var keyCommands: [UIKeyCommand]? {
    [UIKeyCommand(input: "r", modifierFlags: .command, action: #selector(reload))]
  }

  @objc private func reload() {
    DevErrors.onReload?()
  }
}
#endif
