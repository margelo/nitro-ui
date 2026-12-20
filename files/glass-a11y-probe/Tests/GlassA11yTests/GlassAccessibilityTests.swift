import XCTest
import UIKit
@testable import GlassA11y

func probe(_ name: String, _ value: String?) {
  print("PROBE \(name) => \(value.map { "\"\($0)\"" } ?? "nil")")
}

func element(_ text: String) -> UIView {
  let v = UIView()
  v.isAccessibilityElement = true
  v.accessibilityLabel = text
  return v
}

/// Mimics the renderer's LabelView while VoiceOver runs: an accessible label element that reads its text.
final class TextLabel: UILabel {
  override var accessibilityLabel: String? {
    get { text ?? super.accessibilityLabel }
    set { super.accessibilityLabel = newValue }
  }
}

func grouped(_ effect: UIVisualEffect? = nil) -> AccessibleEffectView {
  let v = AccessibleEffectView(effect: effect)
  v.isAccessibilityElement = true
  return v
}

final class A_GlassAccessibilityTests: XCTestCase {
  func testDiagnoseBareUILabel() {
    let l = UILabel(); l.text = "Connect"
    probe("uilabel.isAccessibilityElement", String(l.isAccessibilityElement))
    probe("uilabel.accessibilityLabel", l.accessibilityLabel)
    let v = grouped(); v.contentView.addSubview(l)
    probe("groupedWithBareUILabel", v.accessibilityLabel)
  }

  func testControlPlainEffectViewHasNoLabel() {
    let v = UIVisualEffectView(effect: nil)
    v.isAccessibilityElement = true
    v.contentView.addSubview(element("Connect"))
    probe("plain", v.accessibilityLabel)
    XCTAssertNil(v.accessibilityLabel)
  }

  func testGroupedReadsChildrenInOrder() {
    let v = grouped()
    v.contentView.addSubview(element("Connect"))
    v.contentView.addSubview(element("Use Quick Connect"))
    probe("groupedTwo", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Connect, Use Quick Connect")
  }

  func testLabelViewLikeChild() {
    let v = grouped()
    let l = TextLabel(); l.text = "Connect"; l.isAccessibilityElement = true
    v.contentView.addSubview(l)
    probe("labelViewLike", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Connect")
  }

  func testNotGroupedReturnsNil() {
    let v = AccessibleEffectView(effect: nil)
    v.contentView.addSubview(element("Connect"))
    probe("notGrouped", v.accessibilityLabel)
    XCTAssertNil(v.accessibilityLabel)
  }

  func testExplicitLabelWins() {
    let v = grouped()
    v.contentView.addSubview(element("Connect"))
    v.accessibilityLabel = "Explicit"
    probe("explicit", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Explicit")
    v.accessibilityLabel = nil
    probe("explicitCleared", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Connect")
  }

  func testSkipsHiddenTransparentAndAccessibilityHidden() {
    let v = grouped()
    let hidden = element("Hidden"); hidden.isHidden = true
    let faint = element("Faint"); faint.alpha = 0.005
    let edge = element("Edge"); edge.alpha = 0.01
    let axHidden = element("AXHidden"); axHidden.accessibilityElementsHidden = true
    let empty = element("")
    [hidden, faint, edge, axHidden, empty, element("Visible")].forEach { v.contentView.addSubview($0) }
    probe("skips", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Edge, Visible")
  }

  func testSearchesNonAccessibleGroups() {
    let v = grouped()
    let group = UIView(); group.addSubview(element("Inner"))
    let hiddenGroup = UIView(); hiddenGroup.isHidden = true; hiddenGroup.addSubview(element("InHiddenGroup"))
    let axHiddenGroup = UIView(); axHiddenGroup.accessibilityElementsHidden = true; axHiddenGroup.addSubview(element("InAXHiddenGroup"))
    let el = element("Outer"); el.addSubview(element("Swallowed"))
    [group, hiddenGroup, axHiddenGroup, el].forEach { v.contentView.addSubview($0) }
    probe("groups", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Inner, Outer")
  }

  func testEmptyReturnsNil() {
    let v = grouped()
    v.contentView.addSubview(element(""))
    v.contentView.addSubview(UIView())
    probe("empty", v.accessibilityLabel)
    XCTAssertNil(v.accessibilityLabel)
  }

  func testReflectsChildChanges() {
    let v = grouped()
    let a = element("A"); let b = element("B")
    v.contentView.addSubview(a); v.contentView.addSubview(b)
    XCTAssertEqual(v.accessibilityLabel, "A, B")
    b.accessibilityLabel = "B2"
    a.removeFromSuperview()
    probe("afterChange", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "B2")
  }

  func testWithInteractiveGlassEffectInWindow() throws {
    guard #available(iOS 26.0, *) else { throw XCTSkip("UIGlassEffect needs iOS 26") }
    let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 300, height: 300))
    let effect = UIGlassEffect(style: .regular); effect.isInteractive = true
    let v = grouped(effect)
    v.frame = CGRect(x: 0, y: 0, width: 200, height: 100)
    v.contentView.addSubview(element("Connect"))
    window.addSubview(v); window.isHidden = false; window.layoutIfNeeded()
    v.effect = nil; v.effect = effect; window.layoutIfNeeded()
    probe("glass", v.accessibilityLabel)
    XCTAssertEqual(v.accessibilityLabel, "Connect")
  }

  func testGroupedContainerReadsNestedGlass() throws {
    guard #available(iOS 26.0, *) else { throw XCTSkip("UIGlassContainerEffect needs iOS 26") }
    let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 300, height: 300))
    let container = grouped(UIGlassContainerEffect())
    container.frame = CGRect(x: 0, y: 0, width: 300, height: 200)
    let g1 = AccessibleEffectView(effect: UIGlassEffect(style: .regular))
    g1.frame = CGRect(x: 0, y: 0, width: 100, height: 50)
    g1.contentView.addSubview(element("First"))
    let g2 = AccessibleEffectView(effect: UIGlassEffect(style: .clear))
    g2.frame = CGRect(x: 0, y: 60, width: 100, height: 50)
    g2.contentView.addSubview(element("Second"))
    container.contentView.addSubview(g1); container.contentView.addSubview(g2)
    window.addSubview(container); window.isHidden = false; window.layoutIfNeeded()
    probe("nestedGlass", container.accessibilityLabel)
    XCTAssertEqual(container.accessibilityLabel, "First, Second")
    g1.isAccessibilityElement = true
    probe("nestedGlassGroupedChild", container.accessibilityLabel)
    XCTAssertEqual(container.accessibilityLabel, "First, Second")
  }
}

/// Runs last: tries to load UIKit's accessibility bundle, as VoiceOver would, and reads plain UILabel children.
final class Z_AXBundleTests: XCTestCase {
  func testUILabelChildrenWithAXBundle() throws {
    let root = ProcessInfo.processInfo.environment["IPHONE_SIMULATOR_ROOT"] ?? ""
    let path = root + "/System/Library/AccessibilityBundles/UIKit.axbundle"
    guard let bundle = Bundle(path: path) else { probe("axbundle", "missing at \(path)"); throw XCTSkip("no UIKit.axbundle") }
    let loaded = bundle.load()
    probe("axbundleLoaded", String(loaded))
    let l = UILabel(); l.text = "Connect"
    probe("ax.uilabel.isAccessibilityElement", String(l.isAccessibilityElement))
    probe("ax.uilabel.accessibilityLabel", l.accessibilityLabel)
    let v = grouped()
    v.contentView.addSubview(l)
    let l2 = UILabel(); l2.text = "Use Quick Connect"
    v.contentView.addSubview(l2)
    probe("ax.groupedUILabels", v.accessibilityLabel)
  }
}
