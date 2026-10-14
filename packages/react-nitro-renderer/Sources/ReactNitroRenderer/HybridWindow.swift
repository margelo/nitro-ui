internal import NitroModulesAppleSwift
internal import UIKit

final class HybridWindow: HybridWindowSpec {
  let window: UIWindow
  var screen: any HybridScreenSpec {
    return HybridScreen(screen: window.screen)
  }
  
  init(window: UIWindow) {
    self.window = window
  }
  
  convenience init(scene: any HybridWindowSceneSpec, rootViewController: any HybridViewControllerSpec) throws {
    guard let scene = scene as? HybridWindowScene else {
      throw RuntimeError("The given scene is not of type `HybridWindowScene`!")
    }
    
    let window = UIWindow(windowScene: scene.scene)
    window.rootViewController = rootViewController.viewController
    self.init(window: window)
  }
  
  func makeKeyAndVisible() throws {
    window.makeKeyAndVisible()
  }
}
