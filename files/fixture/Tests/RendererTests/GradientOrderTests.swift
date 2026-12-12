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
let white = RGB(r: 0xff, g: 0xff, b: 0xff)
let blue = RGB(r: 0, g: 0, b: 0xff)

@MainActor
func snapshot(_ layer: CALayer) -> (Int, Int) -> RGB {
  let w = Int(layer.bounds.width), h = Int(layer.bounds.height)
  var data = [UInt8](repeating: 0, count: w * h * 4)
  data.withUnsafeMutableBytes { buf in
    let ctx = CGContext(data: buf.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                        space: CGColorSpace(name: CGColorSpace.sRGB)!,
                        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    ctx.translateBy(x: 0, y: CGFloat(h))
    ctx.scaleBy(x: 1, y: -1)
    layer.render(in: ctx)
  }
  let pixels = data
  return { x, y in
    let i = (y * w + x) * 4
    return RGB(r: Int(pixels[i]), g: Int(pixels[i + 1]), b: Int(pixels[i + 2]))
  }
}

/// Emulates the compositor: siblings drawn in ascending zPosition, ties in array order (stable).
@MainActor
func sortByZ(_ layer: CALayer) {
  guard let subs = layer.sublayers else { return }
  let sorted = subs.enumerated().sorted { a, b in
    a.element.zPosition != b.element.zPosition ? a.element.zPosition < b.element.zPosition : a.offset < b.offset
  }.map { $0.element }
  layer.sublayers = sorted
  for s in sorted { sortByZ(s) }
}

@MainActor
final class GradientOrderTests: XCTestCase {
  func testControlRenderInContextIgnoresZPosition() {
    let root = CALayer()
    root.frame = CGRect(x: 0, y: 0, width: 20, height: 20)
    let top = CALayer(); top.frame = root.bounds; top.backgroundColor = UIColor(rgba: 0xd62828ff).cgColor; top.zPosition = 1
    let bottom = CALayer(); bottom.frame = root.bounds; bottom.backgroundColor = UIColor.blue.cgColor; bottom.zPosition = 0
    root.addSublayer(top)
    root.addSublayer(bottom)
    let raw = snapshot(root)(10, 10)
    sortByZ(root)
    let sorted = snapshot(root)(10, 10)
    print("FIXTURE \(fixtureVariant) control rawRender=\(raw) (red=z-order honored, blue=array order) sortedRender=\(sorted)")
    XCTAssertTrue(sorted.near(red), "sorted render should show the z=1 layer, got \(sorted)")
  }

  func testGradientBackgroundInEitherOrderCompositorOrder() throws {
    for gradientFirst in [true, false] {
      let c = NativeContainerView()
      let gradient = LinearGradientOptions(colors: [Double(0xffffffff), Double(0xffffffff)], locations: nil, start: nil, end: nil)
      if gradientFirst { try c.setBackgroundGradient(gradient) }
      setBorder(c, width: 4, color: UIColor(rgba: 0xd62828ff).cgColor)
      if !gradientFirst { try c.setBackgroundGradient(gradient) }
      let child = UIView(frame: CGRect(x: 0, y: 0, width: 40, height: 40))
      child.backgroundColor = UIColor(rgba: 0x1d3557ff)
      c.styledContent.addSubview(child)
      c.frame = CGRect(x: 0, y: 0, width: 100, height: 100)
      c.layoutIfNeeded()
      let before = c.styledContent.layer.sublayers?.map { "\($0.zPosition)" }.joined(separator: ",") ?? ""
      let rawSide = snapshot(c.layer)(2, 70)
      sortByZ(c.layer)
      let px = snapshot(c.layer)
      let covered = px(2, 36), side = px(2, 70), top = px(70, 2), center = px(50, 50)
      print("FIXTURE \(fixtureVariant) gradientFirst=\(gradientFirst) z=[\(before)] rawSide=\(rawSide) sorted: covered=\(covered) side=\(side) top=\(top) center=\(center)")
      XCTAssertTrue(covered.near(navy), "gradientFirst=\(gradientFirst): child should cover border, got \(covered)")
      XCTAssertTrue(side.near(red), "gradientFirst=\(gradientFirst): side border expected red, got \(side)")
      XCTAssertTrue(top.near(red), "gradientFirst=\(gradientFirst): top border expected red, got \(top)")
      XCTAssertTrue(center.near(white), "gradientFirst=\(gradientFirst): center expected white, got \(center)")
    }
  }

  func testGradientWithShadowsAddedAndRemovedCompositorOrder() throws {
    let c = NativeContainerView()
    try c.setBackgroundGradient(LinearGradientOptions(colors: [Double(0xffffffff), Double(0xffffffff)], locations: nil, start: nil, end: nil))
    setBorder(c, width: 4, color: UIColor(rgba: 0xd62828ff).cgColor)
    let child = UIView(frame: CGRect(x: 0, y: 0, width: 40, height: 40))
    child.backgroundColor = UIColor(rgba: 0x1d3557ff)
    c.styledContent.addSubview(child)
    c.frame = CGRect(x: 0, y: 0, width: 100, height: 100)
    c.layoutIfNeeded()
    for phase in ["shadowed", "unshadowed"] {
      try c.setBoxShadows(phase == "shadowed" ? [BoxShadowOptions(offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 0, color: Double(0x00000080), inset: true)] : [])
      c.layoutIfNeeded()
      sortByZ(c.layer)
      let px = snapshot(c.layer)
      let covered = px(2, 36), side = px(2, 70)
      print("FIXTURE \(fixtureVariant) gradient+\(phase) covered=\(covered) side=\(side)")
      XCTAssertTrue(covered.near(navy), "\(phase): child should cover border, got \(covered)")
      XCTAssertTrue(side.near(red), "\(phase): side border expected red, got \(side)")
    }
  }
}
