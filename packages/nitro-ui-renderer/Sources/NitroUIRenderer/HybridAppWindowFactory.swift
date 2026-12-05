internal import NitroModules
internal import UIKit

final class HybridAppWindowFactory: HybridAppWindowFactorySpec {
  static func create(scene: any HybridWindowSceneSpec,
                     mount: any Callback<any HybridViewControllerSpec, any Callback<(), Void>>) throws -> any HybridWindowSpec {
    let root = try HybridViewController()
    let window = SplashScreenWindow(windowScene: scene.scene)
    root.controller.view.backgroundColor = .white
    root.controller.initialLayoutWindow = window
    window.mountOnFirstLayout = {
      let deliver = try mount.callSync(root)
      try deliver.callSync()
    }
    window.rootViewController = root.controller
    return HybridWindow(window: window)
  }
}
