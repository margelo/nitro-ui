import XCTest
import UIKit
@testable import Renderer

struct RGB: CustomStringConvertible {
  let r: Int, g: Int, b: Int
  var description: String { String(format: "#%02x%02x%02x", r, g, b) }
  func near(_ o: RGB) -> Bool { abs(r - o.r) <= 10 && abs(g - o.g) <= 10 && abs(b - o.b) <= 10 }
}

let red = RGB(r: 0xd6, g: 0x28, b: 0x28)
let navy = RGB(r: 0x1d, g: 0x35, b: 0x57)
let green = RGB(r: 0x2a, g: 0x9d, b: 0x8f)
let white = RGB(r: 0xff, g: 0xff, b: 0xff)
let black = RGB(r: 0, g: 0, b: 0)

@MainActor
func snapshot(_ view: UIView) -> (Int, Int) -> RGB {
  let w = Int(view.bounds.width), h = Int(view.bounds.height)
  var data = [UInt8](repeating: 0, count: w * h * 4)
  data.withUnsafeMutableBytes { buf in
    let ctx = CGContext(data: buf.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                        space: CGColorSpace(name: CGColorSpace.sRGB)!,
                        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.translateBy(x: 0, y: CGFloat(h))
    ctx.scaleBy(x: 1, y: -1)
    view.layer.render(in: ctx)
  }
  let pixels = data
  return { x, y in
    let i = (y * w + x) * 4
    return RGB(r: Int(pixels[i]), g: Int(pixels[i + 1]), b: Int(pixels[i + 2]))
  }
}

@MainActor
func addChild(_ c: NativeContainerView, _ frame: CGRect, _ rgba: UInt32) -> UIView {
  let child = UIView(frame: frame)
  child.backgroundColor = UIColor(rgba: rgba)
  c.styledContent.addSubview(child)
  return child
}

@MainActor
func makeContainer(radius: CGFloat = 0, curve: CALayerCornerCurve = .circular, clip: Bool = false) -> (NativeContainerView, UIView) {
  let c = NativeContainerView()
  c.backgroundColor = .white
  c.styledContent.layer.cornerCurve = curve
  // Props arrive before layout, while the container is still 0x0.
  setBorder(c, width: 4, color: UIColor(rgba: 0xd62828ff).cgColor)
  c.requestedCornerRadius = radius
  c.styledContent.clipsToBounds = clip
  let child = addChild(c, CGRect(x: 0, y: 0, width: 40, height: 40), 0x1d3557ff)
  c.frame = CGRect(x: 0, y: 0, width: 100, height: 100)
  c.layoutIfNeeded()
  return (c, child)
}

@MainActor
final class BorderOrderTests: XCTestCase {
  private func check(_ c: NativeContainerView, _ label: String, file: StaticString = #filePath, line: UInt = #line) {
    let px = snapshot(c)
    let covered = px(2, 36), side = px(2, 70), top = px(70, 2), center = px(50, 50)
    print("FIXTURE \(fixtureVariant) \(label) covered=\(covered) side=\(side) top=\(top) center=\(center)")
    XCTAssertTrue(covered.near(navy), "\(label): child should cover border at (2,36), got \(covered)", file: file, line: line)
    XCTAssertTrue(side.near(red), "\(label): border at (2,70) expected red, got \(side)", file: file, line: line)
    XCTAssertTrue(top.near(red), "\(label): border at (70,2) expected red, got \(top)", file: file, line: line)
    XCTAssertTrue(center.near(white), "\(label): center expected white, got \(center)", file: file, line: line)
  }

  func testChildCoversBorderAcrossCornersClipAndShadows() throws {
    let cases: [(String, CGFloat, CALayerCornerCurve, Bool)] = [
      ("square", 0, .circular, false), ("square-clip", 0, .circular, true),
      ("rounded", 12, .circular, false), ("rounded-clip", 12, .circular, true),
      ("continuous", 20, .continuous, false), ("continuous-clip", 20, .continuous, true),
    ]
    for (name, r, curve, clip) in cases {
      let (c, _) = makeContainer(radius: r, curve: curve, clip: clip)
      check(c, "\(name)/plain")
      try c.setBoxShadows([BoxShadowOptions(offsetX: 0, offsetY: 4, blurRadius: 8, spreadDistance: 2, color: Double(0x00000080), inset: false)])
      c.layoutIfNeeded()
      check(c, "\(name)/shadowed")
      try c.setBoxShadows([])
      c.layoutIfNeeded()
      check(c, "\(name)/unshadowed")
    }
  }

  func testLaterInsertedAndAppendedChildrenCoverBorder() {
    let (c, child) = makeContainer()
    let below = UIView(frame: CGRect(x: 0, y: 60, width: 40, height: 40))
    below.backgroundColor = UIColor(rgba: 0x2a9d8fff)
    c.styledContent.insertSubview(below, belowSubview: child)
    _ = addChild(c, CGRect(x: 60, y: 0, width: 40, height: 40), 0x2a9d8fff)
    let px = snapshot(c)
    let inserted = px(2, 70), appended = px(70, 2), bare = px(50, 97)
    print("FIXTURE \(fixtureVariant) later-children inserted=\(inserted) appended=\(appended) bare=\(bare)")
    XCTAssertTrue(inserted.near(green), "insertBefore child should cover border, got \(inserted)")
    XCTAssertTrue(appended.near(green), "appended child should cover border, got \(appended)")
    XCTAssertTrue(bare.near(red), "uncovered bottom border should stay red, got \(bare)")
    let hit = c.hitTest(CGPoint(x: 2, y: 50), with: nil)
    print("FIXTURE \(fixtureVariant) hitTest(2,50) isContainer=\(hit === c)")
    XCTAssertTrue(hit === c, "a tap on the bare border should hit the container, got \(String(describing: hit))")
  }

  func testGradientBackgroundInEitherOrder() throws {
    for gradientFirst in [true, false] {
      let c = NativeContainerView()
      let gradient = LinearGradientOptions(colors: [Double(0xffffffff), Double(0xffffffff)], locations: nil, start: nil, end: nil)
      if gradientFirst { try c.setBackgroundGradient(gradient) }
      setBorder(c, width: 4, color: UIColor(rgba: 0xd62828ff).cgColor)
      if !gradientFirst { try c.setBackgroundGradient(gradient) }
      _ = addChild(c, CGRect(x: 0, y: 0, width: 40, height: 40), 0x1d3557ff)
      c.frame = CGRect(x: 0, y: 0, width: 100, height: 100)
      c.layoutIfNeeded()
      let z = c.styledContent.layer.sublayers?.map { "\($0.zPosition)" }.joined(separator: ",") ?? ""
      print("FIXTURE \(fixtureVariant) gradientFirst=\(gradientFirst) sublayerZ=[\(z)]")
      check(c, "gradient-first=\(gradientFirst)")
    }
  }

  func testBorderFollowsResize() {
    let (c, _) = makeContainer()
    c.frame = CGRect(x: 0, y: 0, width: 160, height: 60)
    c.layoutIfNeeded()
    let px = snapshot(c)
    let right = px(157, 30), bottom = px(100, 57), inside = px(80, 30)
    let frame = borderLayer(c).map { "\($0.frame)" } ?? "nil"
    print("FIXTURE \(fixtureVariant) resize right=\(right) bottom=\(bottom) inside=\(inside) borderLayerFrame=\(frame)")
    XCTAssertTrue(right.near(red), "right border after resize expected red, got \(right)")
    XCTAssertTrue(bottom.near(red), "bottom border after resize expected red, got \(bottom)")
    XCTAssertTrue(inside.near(white), "interior expected white, got \(inside)")
  }

  func testZeroWidthAndNilColor() {
    let (c, _) = makeContainer()
    setBorder(c, width: 0, color: UIColor(rgba: 0xd62828ff).cgColor)
    let cleared = snapshot(c)(2, 70)
    setBorder(c, width: 4, color: nil)
    let defaultColor = snapshot(c)(2, 70)
    print("FIXTURE \(fixtureVariant) zeroWidth=\(cleared) nilColor=\(defaultColor)")
    XCTAssertTrue(cleared.near(white), "zero width should remove the border, got \(cleared)")
    XCTAssertTrue(defaultColor.near(black), "nil color should draw black, got \(defaultColor)")
  }

  func testBorderChangesAnimateInPropertyAnimator() {
    let (c, _) = makeContainer(radius: 8)
    guard let layer = borderLayer(c) else { return XCTFail("no border layer") }
    let animator = UIViewPropertyAnimator(duration: 2, curve: .easeInOut) {
      setBorder(c, width: 10, color: UIColor.blue.cgColor)
      c.requestedCornerRadius = 30
      c.frame = CGRect(x: 0, y: 0, width: 150, height: 150)
      c.layoutIfNeeded()
    }
    animator.startAnimation()
    let keys = (layer.animationKeys() ?? []).sorted()
    print("FIXTURE \(fixtureVariant) animatedBorderLayerKeys=\(keys)")
    animator.stopAnimation(true)
    XCTAssertTrue(keys.contains("borderWidth"), "borderWidth not animated: \(keys)")
    XCTAssertTrue(keys.contains("borderColor"), "borderColor not animated: \(keys)")
    XCTAssertTrue(keys.contains("cornerRadius"), "cornerRadius not animated: \(keys)")
    XCTAssertTrue(keys.contains { $0.hasPrefix("bounds") }, "size not animated: \(keys)")
  }

  func testBorderAddedInsideAnimationDoesNotGrowFromEmptyFrame() {
    let c = NativeContainerView()
    c.backgroundColor = .white
    c.frame = CGRect(x: 0, y: 0, width: 100, height: 100)
    c.layoutIfNeeded()
    let animator = UIViewPropertyAnimator(duration: 2, curve: .linear) {
      setBorder(c, width: 4, color: UIColor(rgba: 0xd62828ff).cgColor)
    }
    animator.startAnimation()
    let layer = borderLayer(c)
    let keys = (layer?.animationKeys() ?? []).sorted()
    let frame = layer.map { "\($0.frame)" } ?? "nil"
    print("FIXTURE \(fixtureVariant) addedInAnimation keys=\(keys) frame=\(frame)")
    animator.stopAnimation(true)
    XCTAssertNotNil(layer)
    XCTAssertFalse(keys.contains { $0.hasPrefix("bounds") || $0.hasPrefix("position") }, "border grew from an empty frame: \(keys)")
  }
}
