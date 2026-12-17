internal import NitroUIRenderer
public import UIKit

/// Shows the window that JavaScript creates with `registerRoot`.
open class NitroUISceneDelegate: UIResponder, UIWindowSceneDelegate {
  public var window: UIWindow?

  open func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene else { return }
    NitroUIAppDelegate.devLoader?.bind(to: windowScene)
    // A dev loader runs the JavaScript after the scene connects, and mounts it once it has.
    if NitroUIAppDelegate.devLoader == nil || RegisterRootCallback.isRegistered {
      mountRoot(in: windowScene)
    }
  }

  open func sceneDidBecomeActive(_ scene: UIScene) {
    guard let windowScene = scene as? UIWindowScene else { return }
    NitroUIAppDelegate.devLoader?.bind(to: windowScene)
  }

  open func sceneDidDisconnect(_ scene: UIScene) {
    guard let windowScene = scene as? UIWindowScene else { return }
    NitroUIAppDelegate.devLoader?.unbind(from: windowScene)
    // The runtime outlives the scene, and a scene that connects again mounts a new window.
    if let window {
      RegisterRootCallback.onSceneDisconnected(window)
    }
    window = nil
  }

  func mountRoot(in scene: UIWindowScene) {
    do {
      let window = try RegisterRootCallback.onSceneCreated(scene)
      window.makeKeyAndVisible()
      if let previous = self.window, previous !== window {
        retire(previous)
      }
      self.window = window
    } catch {
      fatalError("Could not mount NitroUI: \(error)")
    }
  }

  /// Takes down the window of a runtime that a reload replaced. UIKit can keep that window alive, for example while
  /// one of its text fields is focused, so releasing it is not enough to remove it from the screen.
  private func retire(_ window: UIWindow) {
    window.endEditing(true)
    window.isHidden = true
    window.windowScene = nil
  }
}
