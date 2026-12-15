import XCTest
import UIKit
import NitroLayout

// Verbatim copy of the expression added in LayoutNode.swift by this PR.
private func prPixelsPerPoint() -> Float {
  let scale = UITraitCollection.current.displayScale
  return scale > 0 ? Float(scale) : 1
}

private final class ProbeView: UIView {
  var seenScale: CGFloat = -1
  var seenPR: Float = -1
  override func layoutSubviews() {
    super.layoutSubviews()
    seenScale = UITraitCollection.current.displayScale
    seenPR = prPixelsPerPoint()
  }
}

final class LayoutScaleTests: XCTestCase {
  private func layout(scale: Float) -> (a: NLFrame, text: NLFrame, b: NLFrame) {
    let root = NLCreate(scale)!
    let a = NLCreate(scale)!
    let text = NLCreate(scale)!
    let b = NLCreate(scale)!
    let box = UnsafeMutablePointer<Float>.allocate(capacity: 1)
    box.pointee = 44.2
    NLSetHeight(a, 200.2, NLPoint)
    NLSetMeasureCallback(text, box) { ctx, _, _, _, _ in
      let h = ctx!.assumingMemoryBound(to: Float.self).pointee
      return NLSize(width: 100.2, height: h)
    }
    NLSetHeight(b, 10, NLPoint)
    NLAppendChild(root, a)
    NLAppendChild(root, text)
    NLAppendChild(root, b)
    NLSolve(root, 390, 800)
    let result = (NLGetFrame(a), NLGetFrame(text), NLGetFrame(b))
    print("SCALE: scale=\(scale) a=\(result.0) text=\(result.1) b=\(result.2)")
    NLDestroy(b); NLDestroy(text); NLDestroy(a); NLDestroy(root)
    box.deallocate()
    return result
  }

  func testScale3RoundsToThirds() {
    let r = layout(scale: 3)
    XCTAssertEqual(r.a.height, 200.333, accuracy: 0.01)
    XCTAssertEqual(r.text.y, 200.333, accuracy: 0.01)
    XCTAssertEqual(r.text.height, 44.333, accuracy: 0.01)
  }

  func testScale1RoundsToPoints() {
    let r = layout(scale: 1)
    XCTAssertEqual(r.text.y, 200, accuracy: 0.01)
    XCTAssertEqual(r.text.height, 45, accuracy: 0.01)
  }

  func testTraitScaleOutsideViewContext() {
    let current = UITraitCollection.current.displayScale
    let screen = UIScreen.main.scale
    print("SCALE: outside-context current.displayScale=\(current) screen=\(screen) pr=\(prPixelsPerPoint())")
    XCTAssertEqual(prPixelsPerPoint(), Float(screen), "PR scale outside view context falls back instead of matching the screen")
  }

  func testTraitScaleInsideLayoutSubviews() {
    let window = UIWindow(frame: UIScreen.main.bounds)
    let probe = ProbeView(frame: CGRect(x: 0, y: 0, width: 100, height: 100))
    window.addSubview(probe)
    window.isHidden = false
    probe.setNeedsLayout()
    probe.layoutIfNeeded()
    let screen = UIScreen.main.scale
    print("SCALE: in-layoutSubviews current.displayScale=\(probe.seenScale) screen=\(screen) pr=\(probe.seenPR) windowTrait=\(window.traitCollection.displayScale)")
    XCTAssertEqual(probe.seenPR, Float(screen))
  }
}
