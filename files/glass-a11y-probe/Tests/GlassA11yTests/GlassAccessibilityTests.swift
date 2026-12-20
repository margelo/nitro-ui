import XCTest
import UIKit
@testable import GlassA11y

final class GlassAccessibilityTests: XCTestCase {
  private func label(_ text: String) -> UILabel {
    let l = UILabel()
    l.text = text
    return l
  }

  private func grouped(_ effect: UIVisualEffect? = nil) -> AccessibleEffectView {
    let v = AccessibleEffectView(effect: effect)
    v.isAccessibilityElement = true
    return v
  }

  private func report(_ name: String, _ value: String?) {
    print("PROBE \(name) => \(value.map { "\"\($0)\"" } ?? "nil")")
  }

  func testControlPlainEffectViewHasNoLabel() {
    let v = UIVisualEffectView(effect: nil)
    v.isAccessibilityElement = true
    v.contentView.addSubview(label("Connect"))
    report("plainUIVisualEffectView", v.accessibilityLabel)
    XCTAssertNil(v.accessibilityLabel)
  }

  func testGroupedReadsChildrenInOrder() {
    let v = grouped()
    v.contentView.addSubview(label("Connect"))
    v.contentView.addSubview(label("Use Quick Connect"))
    report("groupedTwoLabels", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Connect, Use Quick Connect")
  }

  func testNotGroupedReturnsNil() {
    let v = AccessibleEffectView(effect: nil)
    v.contentView.addSubview(label("Connect"))
    report("notGrouped", v.accessibilityLabel)
    XCTAssertNil(v.accessibilityLabel)
  }

  func testExplicitLabelWins() {
    let v = grouped()
    v.contentView.addSubview(label("Connect"))
    v.accessibilityLabel = "Explicit"
    report("explicit", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Explicit")
    v.accessibilityLabel = nil
    report("explicitCleared", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Connect")
  }

  func testSkipsHiddenTransparentAndAccessibilityHidden() {
    let v = grouped()
    let hidden = label("Hidden"); hidden.isHidden = true
    let faint = label("Faint"); faint.alpha = 0.005
    let edge = label("Edge"); edge.alpha = 0.01
    let axHidden = label("AXHidden"); axHidden.accessibilityElementsHidden = true
    [hidden, faint, edge, axHidden, label("Visible")].forEach { v.contentView.addSubview($0) }
    report("skips", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Edge, Visible")
  }

  func testSearchesNonAccessibleGroups() {
    let v = grouped()
    let group = UIView(); group.addSubview(label("Inner"))
    let hiddenGroup = UIView(); hiddenGroup.isHidden = true; hiddenGroup.addSubview(label("InHiddenGroup"))
    let element = UIView(); element.isAccessibilityElement = true; element.addSubview(label("Swallowed"))
    [group, hiddenGroup, element].forEach { v.contentView.addSubview($0) }
    report("groups", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Inner")
  }

  func testEmptyChildrenReturnsNil() {
    let v = grouped()
    v.contentView.addSubview(label(""))
    v.contentView.addSubview(UIView())
    report("empty", v.accessibilityLabel)
    XCTAssertNil(v.accessibilityLabel)
  }

  func testReflectsChildChanges() {
    let v = grouped()
    let a = label("A"); let b = label("B")
    v.contentView.addSubview(a); v.contentView.addSubview(b)
    XCTAssertEqual(v.accessibilityLabel, "A, B")
    b.text = "B2"
    a.removeFromSuperview()
    report("afterChange", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "B2")
  }

  func testWithBlurEffectInWindow() {
    let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 300, height: 300))
    let v = grouped(UIBlurEffect(style: .regular))
    v.frame = CGRect(x: 0, y: 0, width: 200, height: 100)
    v.contentView.addSubview(label("Blurred"))
    window.addSubview(v); window.isHidden = false; window.layoutIfNeeded()
    report("blurSubviews", v.subviews.map { String(describing: type(of: $0)) }.joined(separator: ","))
    report("blur", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Blurred")
  }

  func testWithInteractiveGlassEffectInWindow() throws {
    guard #available(iOS 26.0, *) else { throw XCTSkip("UIGlassEffect needs iOS 26") }
    let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 300, height: 300))
    let effect = UIGlassEffect(style: .regular); effect.isInteractive = true
    let v = grouped(effect)
    v.frame = CGRect(x: 0, y: 0, width: 200, height: 100)
    v.contentView.addSubview(label("Connect"))
    window.addSubview(v); window.isHidden = false; window.layoutIfNeeded()
    // Replace the effect as LiquidGlassEffectView.replaceEffect does.
    v.effect = nil
    v.effect = effect
    window.layoutIfNeeded()
    report("glassSubviews", v.subviews.map { String(describing: type(of: $0)) }.joined(separator: ","))
    report("glass", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Connect")
  }

  func testGroupedContainerReadsNestedGlass() throws {
    guard #available(iOS 26.0, *) else { throw XCTSkip("UIGlassContainerEffect needs iOS 26") }
    let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 300, height: 300))
    let container = grouped(UIGlassContainerEffect())
    container.frame = CGRect(x: 0, y: 0, width: 300, height: 200)
    let g1 = AccessibleEffectView(effect: UIGlassEffect(style: .regular))
    g1.frame = CGRect(x: 0, y: 0, width: 100, height: 50)
    g1.contentView.addSubview(label("First"))
    let g2 = AccessibleEffectView(effect: UIGlassEffect(style: .clear))
    g2.frame = CGRect(x: 0, y: 60, width: 100, height: 50)
    g2.contentView.addSubview(label("Second"))
    container.contentView.addSubview(g1)
    container.contentView.addSubview(g2)
    window.addSubview(container); window.isHidden = false; window.layoutIfNeeded()
    report("nestedGlass", container.accessibilityLabel)
    XCTAssertEqual(container.accessibilityLabel, "First, Second")
    // A grouped child glass inside a grouped container contributes its own computed label.
    g1.isAccessibilityElement = true
    report("nestedGlassGroupedChild", container.accessibilityLabel)
    XCTAssertEqual(container.accessibilityLabel, "First, Second")
  }
}
