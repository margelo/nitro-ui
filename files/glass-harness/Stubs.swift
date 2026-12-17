import Foundation

protocol View: AnyObject {}
final class LayoutNode { init() {} }
protocol HybridGestureRecognizerSpec: AnyObject {}
protocol HybridViewSpec: AnyObject {
  associatedtype ViewType: UIView
  var view: ViewType { get }
  var parentReference: (any HybridViewSpec)? { get set }
}
protocol HybridNativeLiquidGlassViewSpec_protocol: HybridViewSpec {}
class HybridNativeLiquidGlassViewSpec_base { init() throws {} }
typealias HybridNativeLiquidGlassViewSpec = HybridNativeLiquidGlassViewSpec_protocol & HybridNativeLiquidGlassViewSpec_base

enum LiquidGlassEffect { case regular, clear, none }
enum LiquidGlassColorScheme { case light, dark, system }
enum UIUserInterfaceStyle { case unspecified, light, dark }

struct ColorError: Error {}
final class UIColor {
  let rgba: UInt32
  init(rgba: Double) throws {
    guard rgba.isFinite, rgba.rounded() == rgba, rgba >= 0, rgba <= 4294967295 else { throw ColorError() }
    self.rgba = UInt32(rgba)
  }
}

class UIView {
  var subviews: [UIView] = []
  weak var superview: UIView?
  var overrideUserInterfaceStyle: UIUserInterfaceStyle = .unspecified
  init() {}
  func addSubview(_ v: UIView) { v.removeFromSuperview(); subviews.append(v); v.superview = self }
  func insertSubview(_ v: UIView, belowSubview s: UIView) {
    v.removeFromSuperview()
    let i = subviews.firstIndex { $0 === s } ?? subviews.count
    subviews.insert(v, at: i); v.superview = self
  }
  func removeFromSuperview() { superview?.subviews.removeAll { $0 === self }; superview = nil }
}

struct GlassCall {
  let kind: String
  let effect: LiquidGlassEffect
  let animated: Bool
  let duration: Double?
  let interactive: Bool
  let tint: UInt32?
}

// Test double for LiquidGlassEffectView: records the state used at each glass update.
final class LiquidGlassEffectView: UIView {
  var glassEffect: LiquidGlassEffect = .regular
  var isInteractive = false
  var glassTintColor: UIColor?
  var animatesChanges = true
  var animationDuration: TimeInterval?
  let contentView = UIView()
  var calls: [GlassCall] = []
  init(effect: Any?) { super.init() }
  private func record(_ kind: String) {
    calls.append(GlassCall(kind: kind, effect: glassEffect, animated: animatesChanges, duration: animationDuration, interactive: isInteractive, tint: glassTintColor?.rgba))
  }
  func updateEffect() { record("update") }
  func replaceEffect() { record("replace") }
}
