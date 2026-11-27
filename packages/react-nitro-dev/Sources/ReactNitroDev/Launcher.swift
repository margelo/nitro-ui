#if DEBUG
import UIKit

/// Shows nearby dev servers and saved bundles.
@MainActor
final class Launcher: NSObject {
  static let shared = Launcher()
  private static let lastServerURLKey = "ReactNitroDev.lastServerURL"
  private static let lastServerNameKey = "ReactNitroDev.lastServerName"
  /// A server passed at launch, as in `simctl launch <device> <bundle> -ReactNitroDevServerURL <url>`.
  /// Test tools use it to open their own server without the list. Only launch arguments set it.
  static let launchServerURL = UserDefaults.standard
    .volatileDomain(forName: UserDefaults.argumentDomain)["ReactNitroDevServerURL"] as? String

  private var window: UIWindow?
  private var onOpen: ((String, Bool) -> Void)?
  private var onClose: (() -> Void)?
  private var shouldRestoreLastServer = true
  private var attemptedURL: String?
  var isVisible: Bool { window != nil }

  private override init() {
    super.init()
    // The first connection can fail before the scene is active.
    NotificationCenter.default.addObserver(
      self, selector: #selector(present), name: UIScene.didActivateNotification, object: nil
    )
  }

  func show(onOpen: @escaping (String, Bool) -> Void, onClose: (() -> Void)?) {
    let restoreLastServer = shouldRestoreLastServer
    shouldRestoreLastServer = false
    if let pendingServer = DevSession.shared.pendingServer {
      DevSession.shared.pendingServer = nil
      attemptedURL = pendingServer.url
      onOpen(pendingServer.url, pendingServer.useSavedBundle)
      return
    }
    if restoreLastServer, let url = Self.launchServerURL {
      attemptedURL = url
      onOpen(url, false)
      return
    }
    let savedBundles = SavedBundles.list()
    if restoreLastServer,
       let url = UserDefaults.standard.string(forKey: Self.lastServerURLKey) ?? savedBundles.first?.serverURL {
      attemptedURL = url
      onOpen(url, savedBundles.contains(where: { $0.serverURL == url }))
      return
    }
    self.onOpen = onOpen
    self.onClose = onClose
    present()
  }

  func hide() {
    onOpen = nil
    onClose = nil
    guard let window else { return }
    let list = (window.rootViewController as? UINavigationController)?.topViewController as? LauncherViewController
    list?.stopBrowsing()
    window.isHidden = true
    self.window = nil
    DevTools.appWindow?.makeKey()
    ErrorSheet.shared.updateNotification()
  }

  private func close() {
    let onClose = self.onClose
    attemptedURL = nil
    hide()
    onClose?()
  }

  private func select(_ url: String, name: String?, useSavedBundle: Bool) {
    attemptedURL = url
    UserDefaults.standard.set(url, forKey: Self.lastServerURLKey)
    UserDefaults.standard.set(name, forKey: Self.lastServerNameKey)
    onOpen?(url, useSavedBundle)
  }

  func markAppLoaded() {
    DevSession.shared.session?.appLoaded = true
    attemptedURL = nil
  }

  @objc private func present() {
    guard onOpen != nil, window == nil, let scene = DevTools.scene,
          scene.activationState == .foregroundActive else { return }

    Toast.shared.hide(animated: false)
    let close: (() -> Void)? = onClose == nil ? nil : { [weak self] in self?.close() }
    let reconnect = attemptedURL.flatMap { url in
      UserDefaults.standard.string(forKey: Self.lastServerNameKey).map { (name: $0, url: url) }
    }
    let list = LauncherViewController(bundles: SavedBundles.list(), reconnect: reconnect, onClose: close) { [weak self] url, name, useSavedBundle in
      self?.select(url, name: name, useSavedBundle: useSavedBundle)
    }
    // A plain window has no ⌘R; above the normal level, DevTools.appWindow skips it.
    let window = UIWindow(windowScene: scene)
    window.windowLevel = .normal + 1
    window.rootViewController = UINavigationController(rootViewController: list)
    self.window = window
    ErrorSheet.shared.updateNotification()
    window.makeKeyAndVisible()
  }
}
#endif
