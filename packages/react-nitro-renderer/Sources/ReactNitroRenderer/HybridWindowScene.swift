internal import NitroModules
internal import UIKit

final class HybridWindowScene: HybridWindowSceneSpec {
  let scene: UIWindowScene
  
  var windows: [any HybridWindowSpec] {
    return scene.windows.map { HybridWindow(window: $0) }
  }
  
  init(scene: UIWindowScene) {
    self.scene = scene
    // The generated base initializer is empty. Wrapping this UIKit object cannot fail.
    try! super.init()
  }
}
