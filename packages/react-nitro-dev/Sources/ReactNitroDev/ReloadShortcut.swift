#if DEBUG
import UIKit

@MainActor
final class ReloadShortcut: NSObject {
  static let shared = ReloadShortcut()

  private let command = UIKeyCommand(input: "r", modifierFlags: .command, action: #selector(UIViewController.reactNitroDevReload))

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
    if root.keyCommands?.contains(command) == true { return }
    root.addKeyCommand(command)
  }
}

#endif
