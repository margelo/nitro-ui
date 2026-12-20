internal import UIKit

final class LiquidGlassEffectView: AccessibleEffectView {
  var glassEffect: LiquidGlassEffect = .regular
  var isInteractive = false
  var glassTintColor: UIColor?
  var animatesChanges = true
  var animationDuration: TimeInterval?

  func updateEffect() {
    let effect = makeEffect()
    guard animatesChanges, #available(iOS 26.0, *) else {
      self.effect = effect
      return
    }
    // Setting the effect in an animation materializes or dematerializes the glass.
    if let animationDuration {
      UIView.animate(withDuration: animationDuration) { self.effect = effect }
    } else {
      UIView.animate { self.effect = effect }
    }
  }

  // A new glass effect doesn't turn off isInteractive on an existing glass, so remove the glass first.
  func replaceEffect() {
    effect = nil
    effect = makeEffect()
  }

  private func makeEffect() -> UIVisualEffect? {
    guard #available(iOS 26.0, *) else {
      return nil
    }
    let style: UIGlassEffect.Style
    switch glassEffect {
    case .regular:
      style = .regular
    case .clear:
      style = .clear
    case .none:
      return nil
    }
    // A glass effect is configured once, so every change creates a new one.
    let effect = UIGlassEffect(style: style)
    effect.isInteractive = isInteractive
    effect.tintColor = glassTintColor
    return effect
  }
}
