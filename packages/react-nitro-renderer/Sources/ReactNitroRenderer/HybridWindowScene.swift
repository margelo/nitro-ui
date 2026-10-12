internal import NitroModulesAppleSwift
internal import UIKit

final class HybridWindowScene: HybridWindowSceneSpec, WindowScene {
  let scene: UIWindowScene
  
  var windows: [any HybridWindowSpec] {
    return scene.windows.map { HybridWindow(window: $0) }
  }
  
  init(scene: UIWindowScene) {
    self.scene = scene
  }
}
