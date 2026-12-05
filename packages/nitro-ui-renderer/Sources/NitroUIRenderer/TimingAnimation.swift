internal import Foundation
internal import QuartzCore

/// The curve of a `CABasicAnimation`: a cubic Bézier timing function over a fixed duration.
/// The curve runs from (0, 0) to (1, 1) through two control points.
final class TimingAnimation: KeyboardAnimation {
  private let duration: Double
  private let p1: CGPoint
  private let p2: CGPoint

  init(animation: CABasicAnimation, fromValue: Double, toValue: Double, timestamp: CFTimeInterval) {
    // Without a timing function both control points stay at the origin, which is a linear curve.
    var first: [Float] = [0, 0]
    var second: [Float] = [0, 0]
    animation.timingFunction?.getControlPoint(at: 1, values: &first)
    animation.timingFunction?.getControlPoint(at: 2, values: &second)
    p1 = CGPoint(x: CGFloat(first[0]), y: CGFloat(first[1]))
    p2 = CGPoint(x: CGFloat(second[0]), y: CGFloat(second[1]))
    duration = animation.duration

    super.init(animation: animation, fromValue: fromValue, toValue: toValue, timestamp: timestamp)
  }

  override func valueAt(time: Double) -> Double {
    guard duration > 0 else { return toValue }
    let fraction = min(time * speed / duration, 1)
    let t = findT(target: fraction) { $0.x }
    let progress = bezier(t: t) { $0.y }
    return fromValue + (toValue - fromValue) * progress
  }

  override func timingAt(value: Double) -> Double {
    guard toValue != fromValue else { return 0 }
    let progress = (value - fromValue) / (toValue - fromValue)
    let clamped = max(min(progress, 1), 0)
    let t = findT(target: clamped) { $0.y }
    let fraction = bezier(t: t) { $0.x }
    return fraction * duration / speed
  }

  private func bezier(t: CGFloat, component: (CGPoint) -> CGFloat) -> CGFloat {
    let u = 1 - t
    // The start point contributes nothing and the end point's component is 1.
    return 3 * u * u * t * component(p1) + 3 * u * t * t * component(p2) + t * t * t
  }

  private func bezierDerivative(t: CGFloat, component: (CGPoint) -> CGFloat) -> CGFloat {
    let u = 1 - t
    return (3 * u * u - 6 * t * u) * component(p1) + (6 * t * u - 3 * t * t) * component(p2) + 3 * t * t
  }

  /// Newton's method for the curve parameter at which one component of the curve reaches `target`.
  private func findT(target: CGFloat, component: (CGPoint) -> CGFloat) -> CGFloat {
    let epsilon: CGFloat = 0.0001
    var t: CGFloat = 0.5
    for _ in 0..<100 {
      let error = bezier(t: t, component: component) - target
      if abs(error) < epsilon { break }
      let derivative = bezierDerivative(t: t, component: component)
      guard derivative != 0 else { break }
      t = max(0, min(t - error / derivative, 1))
    }
    return t
  }
}
