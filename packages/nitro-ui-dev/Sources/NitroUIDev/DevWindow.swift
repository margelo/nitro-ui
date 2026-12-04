#if DEBUG
import UIKit

final class DevWindow: UIWindow {
  override var canBecomeFirstResponder: Bool { true }

  override var keyCommands: [UIKeyCommand]? {
    let menu = UIKeyCommand(input: "m", modifierFlags: .command, action: #selector(toggleDevMenu))
    menu.wantsPriorityOverSystemBehavior = true
    return [
      UIKeyCommand(input: "r", modifierFlags: .command, action: #selector(reload)),
      menu,
    ]
  }

  @objc private func reload() {
    ErrorSheet.shared.onReload?()
  }

  @objc private func toggleDevMenu() {
    DevMenu.shared.toggle()
  }
}
#endif
