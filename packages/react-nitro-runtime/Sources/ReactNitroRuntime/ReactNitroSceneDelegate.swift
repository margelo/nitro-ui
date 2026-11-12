internal import ReactNitroRenderer
public import UIKit

/// Shows the window that JavaScript creates with `registerRoot`.
open class ReactNitroSceneDelegate: UIResponder, UIWindowSceneDelegate {
  public var window: UIWindow?

  open func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene else { return }
    mountRoot(in: windowScene)
  }

  func mountRoot(in scene: UIWindowScene) {
    do {
      let window = try RegisterRootCallback.onSceneCreated(scene)
      window.makeKeyAndVisible()
      self.window = window
    } catch {
      fatalError("Could not mount React Nitro: \(error)")
    }
  }
}
