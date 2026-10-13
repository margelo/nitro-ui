internal import NitroModulesAppleSwift
internal import UIKit

final class HybridApplication: HybridApplicationSpec {
  static func registerRoot(onSceneCreated: any Callback<any HybridWindowSceneSpec, any HybridWindowSpec>) throws {
    try RegisterRootCallback.registerRoot(onSceneCreated: onSceneCreated)
  }
  
  static func createViewController() throws -> any HybridViewControllerSpec {
    return HybridViewController()
  }
  
  static func createWindow(scene: any HybridWindowSceneSpec, viewController: any HybridViewControllerSpec) throws -> any HybridWindowSpec {
    guard let scene = scene as? any WindowScene else {
      throw RuntimeError("The given scene is not of type `WindowScene`!")
    }
    guard let viewController = viewController as? any ViewController else {
      throw RuntimeError("The given viewController is not of type `ViewController`!")
    }
    
    let window = UIWindow(windowScene: scene.scene)
    window.rootViewController = viewController.viewController
    return HybridWindow(window: window)
  }
  
  static func reloadRuntime() throws {
    guard let reloadableRuntime = UIApplication.shared.delegate as? any RuntimeReloadableAppDelegate else {
      throw RuntimeError("Failed to reload Runtime - The main `AppDelegate` does not implement `RuntimeReloadableAppDelegate`!")
    }
    reloadableRuntime.reloadRuntime()
  }
}
