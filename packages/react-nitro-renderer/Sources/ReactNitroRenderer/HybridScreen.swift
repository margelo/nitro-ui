internal import NitroModulesAppleSwift
internal import UIKit

final class HybridScreen: HybridScreenSpec {
  private let screen: UIScreen

  var size: Size {
    return Size(width: screen.bounds.width, height: screen.bounds.height)
  }
  var displayScale: Double {
    return screen.scale
  }
  var brightness: Double {
    return screen.brightness
  }
  
  init(screen: UIScreen) {
    self.screen = screen
  }
}
