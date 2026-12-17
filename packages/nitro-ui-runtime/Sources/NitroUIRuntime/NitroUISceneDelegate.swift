internal import NitroUIRenderer
public import UIKit

/// Shows the window that JavaScript creates with `registerRoot`.
open class NitroUISceneDelegate: UIResponder, UIWindowSceneDelegate {
  public var window: UIWindow?
  private var rootScene: HybridWindowScene?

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

  open func sceneWillEnterForeground(_ scene: UIScene) {
    rootScene?.updateActivationState(.foregroundInactive)
  }

  open func sceneDidBecomeActive(_ scene: UIScene) {
    rootScene?.updateActivationState(.foregroundActive)
    guard let windowScene = scene as? UIWindowScene else { return }
    NitroUIAppDelegate.devLoader?.bind(to: windowScene)
    if let appDelegate = UIApplication.shared.delegate as? NitroUIAppDelegate {
      appDelegate.notifyForegroundLaunchIfNeeded(for: windowScene)
    }
  }

  open func sceneWillResignActive(_ scene: UIScene) {
    rootScene?.updateActivationState(.foregroundInactive)
  }

  open func sceneDidEnterBackground(_ scene: UIScene) {
    rootScene?.updateActivationState(.background)
  }

  open func sceneDidDisconnect(_ scene: UIScene) {
    guard let windowScene = scene as? UIWindowScene else { return }
    rootScene?.updateActivationState(.unattached)
    rootScene?.dispose()
    rootScene = nil
    NitroUIAppDelegate.devLoader?.unbind(from: windowScene)
    // The runtime outlives the scene, and a scene that connects again mounts a new window.
    if let window {
      RegisterRootCallback.onSceneDisconnected(window)
    }
    window = nil
  }

  internal func detachRoot() {
    rootScene?.dispose()
    rootScene = nil
    if let window { RegisterRootCallback.detachWindow(window) }
    window = nil
  }

  internal func mountRootThrowing(in scene: UIWindowScene) throws {
    let root = HybridWindowScene(scene: scene)
    let window: UIWindow
    do {
      window = try RegisterRootCallback.onSceneCreated(root)
    } catch {
      root.dispose()
      throw error
    }
    rootScene?.dispose()
    rootScene = root
    window.makeKeyAndVisible()
    self.window = window
  }

  func mountRoot(in scene: UIWindowScene) {
    if let appDelegate = UIApplication.shared.delegate as? NitroUIAppDelegate {
      appDelegate.mountScene(scene, delegate: self)
      return
    }
    do {
      try mountRootThrowing(in: scene)
    } catch {
      fatalError("Could not mount NitroUI: \(error)")
    }
  }
}
