// Fallback double used only when the simulator SDK predates UIGlassEffect (iOS 26).
internal import UIKit

final class LiquidGlassEffectView: UIVisualEffectView {
  var glassEffect: LiquidGlassEffect = .regular
  var isInteractive = false
  var glassTintColor: UIColor?
  var animatesChanges = true
  var animationDuration: TimeInterval?
  func updateEffect() {}
  func replaceEffect() {}
}
