public import UIKit

/// Receives the URLs and user activities that the app's scenes are opened with, for modules such as nitro-links.
@MainActor
public protocol SceneURLObserver: AnyObject {
  func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions)
  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>)
  func scene(_ scene: UIScene, continue userActivity: NSUserActivity)
}
