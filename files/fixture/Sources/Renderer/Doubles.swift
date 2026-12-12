// Test doubles for the nitrogen-generated structs used by NativeContainerView and ShadowLayers.
import UIKit

struct Point: Equatable {
  let x: Double
  let y: Double
}

struct LinearGradientOptions: Equatable {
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
