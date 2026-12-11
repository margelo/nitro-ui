internal import NitroUIRenderer
public import UIKit

/// Shows the window that JavaScript creates with `registerRoot`.
open class NitroUISceneDelegate: UIResponder, UIWindowSceneDelegate {
  public var window: UIWindow?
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
    for observer in Self.urlObservers {
      observer.scene(scene, openURLContexts: URLContexts)
    }
  }

  open func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    for observer in Self.urlObservers {
      observer.scene(scene, continue: userActivity)
    }
  }

  open func sceneDidBecomeActive(_ scene: UIScene) {
    guard let windowScene = scene as? UIWindowScene else { return }
    NitroUIAppDelegate.devLoader?.bind(to: windowScene)
  }

  open func sceneDidDisconnect(_ scene: UIScene) {
    guard let windowScene = scene as? UIWindowScene else { return }
    NitroUIAppDelegate.devLoader?.unbind(from: windowScene)
  }

  func mountRoot(in scene: UIWindowScene) {
    do {
      let window = try RegisterRootCallback.onSceneCreated(scene)
      window.makeKeyAndVisible()
      self.window = window
    } catch {
      fatalError("Could not mount NitroUI: \(error)")
    }
  }
}
