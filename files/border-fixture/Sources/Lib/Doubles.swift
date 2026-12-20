// Test doubles for the nitrogen-generated structs used by NativeContainerView.
struct Point {
  let x: Double
  let y: Double
  init(x: Double, y: Double) { self.x = x; self.y = y }
}

struct LinearGradientOptions {
  let colors: [Double]
  let locations: [Double]?
  let start: Point?
  let end: Point?
}

struct BoxShadowOptions: Equatable {
  let offsetX: Double
  let offsetY: Double
  let blurRadius: Double
  let spreadDistance: Double
  let color: Double
  let inset: Bool
}
