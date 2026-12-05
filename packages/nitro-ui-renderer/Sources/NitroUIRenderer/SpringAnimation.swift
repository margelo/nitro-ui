internal import Foundation
internal import QuartzCore

/// The curve of a `CASpringAnimation`.
final class SpringAnimation: KeyboardAnimation {
  /// Damping ratio.
  private let zeta: Double
  /// Undamped angular frequency of the oscillator.
  private let omega0: Double
  /// Angular frequency of the damped oscillation. Zero when the spring does not oscillate.
  private let omega1: Double
  private let isUnderDamped: Bool
  // Coefficients of the solution for the spring's damping.
  private let a: Double
  private let b: Double

  init(animation: CASpringAnimation, fromValue: Double, toValue: Double, timestamp: CFTimeInterval) {
    let stiffness = Double(animation.stiffness)
    let damping = Double(animation.damping)
    let mass = Double(animation.mass)
    let v0 = -Double(animation.initialVelocity)
    let x0 = toValue - fromValue

    zeta = damping / (2 * sqrt(stiffness * mass))
    omega0 = sqrt(stiffness / mass)
    isUnderDamped = zeta < 1
    if isUnderDamped {
      omega1 = omega0 * sqrt(1 - zeta * zeta)
      a = (v0 + zeta * omega0 * x0) / omega1
      b = x0
    } else {
      // Core Animation runs an overdamped spring as a critically damped one. Recordings of the keyboard confirm it.
      omega1 = 0
      a = x0
      b = v0 + omega0 * x0
    }

    super.init(animation: animation, fromValue: fromValue, toValue: toValue, timestamp: timestamp)
  }

  override func valueAt(time: Double) -> Double {
    let t = time * speed
    if isUnderDamped {
      let envelope = exp(-zeta * omega0 * t)
      let angle = omega1 * t
      return toValue - envelope * (a * sin(angle) + b * cos(angle))
    }
    let envelope = exp(-omega0 * t)
    return toValue - envelope * (a + b * t)
  }
}
