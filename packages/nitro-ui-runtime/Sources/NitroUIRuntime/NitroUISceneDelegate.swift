internal import NitroUIRenderer
public import UIKit

/// Shows the window that JavaScript creates with `registerRoot`.
open class NitroUISceneDelegate: UIResponder, UIWindowSceneDelegate {
  public var window: UIWindow?
  private var rootScene: HybridWindowScene?
  private var pendingURLs: [String] = []

  /// The options the app's first scene connected with, or nil before it connects.
  public private(set) static var firstConnectionOptions: UIScene.ConnectionOptions?
  private static var urlObservers: [any SceneURLObserver] = []

  /// Adds an observer for the scenes that connect and the URLs they open from now on.
  public static func addURLObserver(_ observer: any SceneURLObserver) {
    urlObservers.append(observer)
  }

  open func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene else { return }
    for context in connectionOptions.urlContexts { receiveURL(context.url) }
    for activity in connectionOptions.userActivities { receiveUserActivity(activity) }
    if Self.firstConnectionOptions == nil { Self.firstConnectionOptions = connectionOptions }
    for observer in Self.urlObservers {
      observer.scene(scene, willConnectTo: session, options: connectionOptions)
    }
    NitroUIAppDelegate.devLoader?.bind(to: windowScene)
    // A dev loader runs the JavaScript after the scene connects, and mounts it once it has.
    if NitroUIAppDelegate.devLoader == nil || RegisterRootCallback.isRegistered {
      mountRoot(in: windowScene)
    }
  }

  open func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    for context in URLContexts { receiveURL(context.url) }
    for observer in Self.urlObservers {
      observer.scene(scene, openURLContexts: URLContexts)
    }
  }

  open func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    receiveUserActivity(userActivity)
    for observer in Self.urlObservers {
      observer.scene(scene, continue: userActivity)
    }
  }

  private func receiveUserActivity(_ activity: NSUserActivity) {
    guard activity.activityType == NSUserActivityTypeBrowsingWeb, let url = activity.webpageURL else { return }
    receiveURL(url)
  }

  private func receiveURL(_ url: URL) {
    let value = url.absoluteString
    if let rootScene {
      rootScene.receiveURL(value)
    } else {
      pendingURLs.append(value)
    }
  }

  open func sceneDidBecomeActive(_ scene: UIScene) {
    guard let windowScene = scene as? UIWindowScene else { return }
    NitroUIAppDelegate.devLoader?.bind(to: windowScene)
  }

  open func sceneDidDisconnect(_ scene: UIScene) {
    guard let windowScene = scene as? UIWindowScene else { return }
    rootScene?.dispose()
    rootScene = nil
    pendingURLs.removeAll()
    NitroUIAppDelegate.devLoader?.unbind(from: windowScene)
  }

  func mountRoot(in scene: UIWindowScene) {
    do {
      rootScene?.dispose()
      let root = HybridWindowScene(scene: scene, initialURLs: pendingURLs)
      pendingURLs.removeAll()
      rootScene = root
      let window = try RegisterRootCallback.onSceneCreated(root)
      window.makeKeyAndVisible()
      self.window = window
    } catch {
      fatalError("Could not mount NitroUI: \(error)")
    }
  }
}
