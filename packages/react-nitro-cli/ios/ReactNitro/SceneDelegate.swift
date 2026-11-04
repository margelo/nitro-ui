import ReactNitroRenderer
import UIKit

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    mountRoot(in: scene)
  }

  func mountRoot(in scene: UIScene) {
    guard let windowScene = scene as? UIWindowScene else { return }
    do {
      let window = try RegisterRootCallback.onSceneCreated(windowScene)
      window.makeKeyAndVisible()
      self.window = window
    } catch {
      fatalError("Could not mount React Nitro: \(error)")
    }
  }
}
