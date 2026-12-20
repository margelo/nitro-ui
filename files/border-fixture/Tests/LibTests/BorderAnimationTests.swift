import XCTest
import UIKit
@testable import Lib

final class BorderAnimationTests: XCTestCase {
  private func allLayers(_ layer: CALayer) -> [CALayer] {
    [layer] + (layer.sublayers ?? []).flatMap { allLayers($0) }
  }

  private func value(_ v: Any?) -> String {
    guard let v else { return "nil" }
    let obj = v as AnyObject
    if CFGetTypeID(obj) == CGColor.typeID {
      let color = unsafeBitCast(obj, to: CGColor.self)
      return "rgba\((color.components ?? []).map { Double(round($0 * 100) / 100) })"
    }
    return "\(v)"
  }

  private func describe(_ a: CAAnimation) -> String {
    guard let b = a as? CABasicAnimation else { return String(describing: type(of: a)) }
    return "from=\(value(b.fromValue)) to=\(value(b.toValue)) additive=\(b.isAdditive)"
  }

  private func makeContainer() -> NativeContainerView {
    let container = NativeContainerView(frame: CGRect(x: 0, y: 0, width: 96, height: 96))
    container.backgroundColor = .white
    let child = UIView(frame: CGRect(x: -4, y: -4, width: 40, height: 40))
    child.backgroundColor = .blue
    container.addSubview(child)
    applyBorderColor(container, UIColor(red: 0.84, green: 0.16, blue: 0.16, alpha: 1).cgColor)
    container.layoutIfNeeded()
    return container
  }

  private func report(_ name: String, _ container: NativeContainerView) -> (Int, [String]) {
    var widths = 0
    var colors: [String] = []
    for layer in allLayers(container.layer) {
      for key in layer.animationKeys() ?? [] {
        guard let anim = layer.animation(forKey: key) else { continue }
        let path = (anim as? CAPropertyAnimation)?.keyPath ?? key
        if path == "borderWidth" { widths += 1 }
        if path == "borderColor" { colors.append(describe(anim)) }
        print("RESULT \(name) layer=\(type(of: layer.delegate as AnyObject)) key=\(key) path=\(path) \(describe(anim))")
      }
    }
    print("RESULT \(name): borderWidth animations=\(widths) borderColor animations=\(colors.count)")
    return (widths, colors)
  }

  func testPropertyAnimatorAddsBorderWithoutRecoloringFromBlack() {
    let container = makeContainer()
    let animator = UIViewPropertyAnimator(duration: 1, curve: .linear) {
      applyBorder(container, width: 4)
    }
    animator.startAnimation()
    let (widths, colors) = report("propertyAnimator", container)
    animator.stopAnimation(true)
    XCTAssertGreaterThan(widths, 0, "sanity: no borderWidth animation was recorded")
    XCTAssertEqual(colors, [], "borderColor set before the animation was animated again")
  }

  func testUIViewAnimateAddsBorderWithoutRecoloringFromBlack() {
    let container = makeContainer()
    UIView.animate(withDuration: 1) {
      applyBorder(container, width: 4)
    }
    let (widths, colors) = report("uiviewAnimate", container)
    XCTAssertGreaterThan(widths, 0, "sanity: no borderWidth animation was recorded")
    XCTAssertEqual(colors, [], "borderColor set before the animation was animated again")
  }
}
