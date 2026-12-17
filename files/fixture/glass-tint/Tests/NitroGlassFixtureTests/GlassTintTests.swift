import XCTest
import UIKit
import NitroUIRenderer
@testable import NitroGlassFixture

@MainActor
final class GlassTintTests: XCTestCase {
  private func bytes(_ color: UIColor?) -> [Int]? {
    guard let color else { return nil }
    var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
    guard color.getRed(&r, green: &g, blue: &b, alpha: &a) else { return nil }
    return [r, g, b, a].map { Int(($0 * 255).rounded()) }
  }

  // A ref assignment (or one inside view.animate) sets the property without a React commit.
  func testDirectAssignmentAppliesTintWithoutAfterUpdate() throws {
    let glass = try HybridNativeLiquidGlassView()
    glass.tintColor = Double(0xff0000ff)
    XCTAssertEqual(bytes(glass.view.glassTintColor), [255, 0, 0, 255],
                   "tintColor assigned directly was not applied to the glass view")
  }

  func testRendererFlowAppliesAndClearsTint() throws {
    let glass = try HybridNativeLiquidGlassView()
    glass.tintColor = Double(0x00ff0080)
    try glass.afterUpdate()
    XCTAssertEqual(bytes(glass.view.glassTintColor), [0, 255, 0, 128])
    glass.tintColor = nil
    try glass.afterUpdate()
    XCTAssertNil(glass.view.glassTintColor, "clearing the tint left a color")
  }

  func testFractionalTintIsRejectedThenRecovers() throws {
    let glass = try HybridNativeLiquidGlassView()
    glass.tintColor = Double(0xff0000ff) + 0.5
    XCTAssertThrowsError(try glass.afterUpdate(), "fractional tint was accepted")
    XCTAssertNotEqual(bytes(glass.view.glassTintColor), [255, 0, 0, 255], "fractional tint was truncated and applied")
    glass.tintColor = Double(0x0000ffff)
    try glass.afterUpdate()
    XCTAssertEqual(bytes(glass.view.glassTintColor), [0, 0, 255, 255])
  }

  func testIntegerLiteralUsesNonThrowingInitializer() {
    let color = UIColor(rgba: 0x336699ff)
    XCTAssertEqual(bytes(color), [0x33, 0x66, 0x99, 0xff])
  }
}
