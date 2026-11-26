internal import CoreGraphics
internal import NitroModules
internal import VisionCamera

final class HybridMeteringPoint: HybridMeteringPointSpec, NativeMeteringPoint {
  let meteringPoint: VisionCamera::MeteringPoint
  let relativeX: Double
  let relativeY: Double
  let relativeSize: Double?
  let normalizedSize: Double

  var normalizedX: Double {
    return meteringPoint.location.x
  }
  var normalizedY: Double {
    return meteringPoint.location.y
  }

  init(normalizedX: Double, normalizedY: Double, normalizedSize: Double) throws {
    self.meteringPoint = VisionCamera::MeteringPoint(location: CGPoint(x: normalizedX, y: normalizedY))
    self.relativeX = normalizedX
    self.relativeY = normalizedY
    self.relativeSize = normalizedSize
    self.normalizedSize = normalizedSize
    try super.init()
  }

  init(
    meteringPoint: VisionCamera::MeteringPoint, relativeX: Double, relativeY: Double, relativeSize: Double?
  ) throws {
    self.meteringPoint = meteringPoint
    self.relativeX = relativeX
    self.relativeY = relativeY
    self.relativeSize = relativeSize
    if let relativeSize {
      let fullX = relativeX / meteringPoint.location.x
      self.normalizedSize = relativeSize / fullX
    } else {
      self.normalizedSize = 0.1
    }
    try super.init()
  }
}
