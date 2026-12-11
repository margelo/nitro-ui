#if DEBUG
import UIKit

@MainActor
final class DevShortcuts: NSObject {
  static let shared = DevShortcuts()

  private let commands: [UIKeyCommand] = {
    let menu = UIKeyCommand(input: "m", modifierFlags: .command, action: #selector(UIViewController.nitroUIDevMenu))
    menu.wantsPriorityOverSystemBehavior = true
    let widgetPreview = UIKeyCommand(
      input: "w",
      modifierFlags: [.command, .shift],
      action: #selector(UIViewController.nitroUIDevWidgetPreview)
    )
    widgetPreview.wantsPriorityOverSystemBehavior = true
    return [
      UIKeyCommand(input: "r", modifierFlags: .command, action: #selector(UIViewController.nitroUIDevReload)),
      menu,
      widgetPreview,
    ]
  }()

  private override init() {
    super.init()
    NotificationCenter.default.addObserver(
      self, selector: #selector(windowBecameKey(_:)), name: UIWindow.didBecomeKeyNotification, object: nil
    )
  }

  func install() {
    if let window = DevTools.appWindow { add(to: window) }
  }

  @objc private func windowBecameKey(_ notification: Notification) {
    if let window = notification.object as? UIWindow { add(to: window) }
  }

  private func add(to window: UIWindow) {
    guard window.windowLevel == .normal, let root = window.rootViewController else { return }
    for command in commands where root.keyCommands?.contains(command) != true {
      root.addKeyCommand(command)
    }
  }
}

#endif
