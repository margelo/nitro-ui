internal import NitroUICore
public import NitroUIRenderer
public import UIKit

/// Runs the app's JavaScript and reloads it in a new runtime.
open class NitroUIAppDelegate: UIResponder, UIApplicationDelegate, @MainActor RuntimeReloadableAppDelegate {
  public static var devLoader: (any DevLoader)?
  private lazy var runtime = JSRuntime()

  open func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    LinkingHost.didFinishLaunching(options: launchOptions)
    if let devLoader = Self.devLoader {
      devLoader.showLauncher { [weak self] in self?.mountRoots() }
    } else {
      runJavaScript()
    }
    return true
  }

  open func application(
    _ application: UIApplication,
    configurationForConnecting connectingSceneSession: UISceneSession,
    options: UIScene.ConnectionOptions
  ) -> UISceneConfiguration {
    return UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
  }

  open func application(
    _ application: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    guard Bundle.main.object(forInfoDictionaryKey: "UIApplicationSceneManifest") == nil else {
      return false
    }
    LinkingHost.openFromApplication(url)
    return true
  }

  open func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([any UIUserActivityRestoring]?) -> Void
  ) -> Bool {
    guard Bundle.main.object(forInfoDictionaryKey: "UIApplicationSceneManifest") == nil else {
      return false
    }
    return LinkingHost.open(userActivity)
  }

  open func applicationDidBecomeActive(_ application: UIApplication) {
    LinkingHost.didBecomeActive()
  }

  open func applicationDidReceiveMemoryWarning(_ application: UIApplication) {
    if let devLoader = Self.devLoader {
      devLoader.handleMemoryPressure()
    } else {
      runtime.handleMemoryPressure()
    }
  }

  public func reloadRuntime() {
    // JavaScript calls this, so the old runtime is replaced after the call returns.
    DispatchQueue.main.async {
      if let devLoader = Self.devLoader {
        devLoader.showLauncher { [weak self] in self?.mountRoots() }
        return
      }
      self.runtime = JSRuntime()
      self.runJavaScript()
      self.mountRoots()
    }
  }

  private func mountRoots() {
    for scene in UIApplication.shared.connectedScenes {
      guard let windowScene = scene as? UIWindowScene, let delegate = scene.delegate as? NitroUISceneDelegate else {
        continue
      }
      delegate.mountRoot(in: windowScene)
    }
  }

  private func runJavaScript() {
    #if DEBUG
    let file = "main.js"
    #else
    let file = "main.hbc"
    #endif
    let url = Bundle.main.bundleURL.appendingPathComponent(file)
    do {
      _ = try runtime.runJavaScript(fromFileURL: url, sourceURL: url)
    } catch {
      fatalError("Could not start NitroUI: \(error)")
    }
  }
}
