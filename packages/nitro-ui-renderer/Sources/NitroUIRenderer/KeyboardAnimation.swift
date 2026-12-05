internal import Foundation
internal import QuartzCore

/// A model of an animation UIKit moves the keyboard with: where the keyboard is at a given time, and at which time
/// it passes a given place.
/// The models come from react-native-keyboard-controller.
class KeyboardAnimation {
  private static let frame = 1.0 / 60

  /// The animation being modeled. Core Animation sets its begin time once the animation is committed.
  private weak var animation: (any CAMediaTiming)?
  let fromValue: Double
  let toValue: Double
  let speed: Double
  /// When this model was made, on the clock of the layer that carries the animation.
  private let timestamp: CFTimeInterval

  init(animation: any CAMediaTiming, fromValue: Double, toValue: Double, timestamp: CFTimeInterval) {
    self.animation = animation
    self.fromValue = fromValue
    self.toValue = toValue
    self.timestamp = timestamp
    speed = Double(animation.speed)
  }

  /// How long after this model was made the animation started, within one frame.
  var diff: Double {
    let beginTime = animation?.beginTime ?? timestamp
    return (beginTime - timestamp).truncatingRemainder(dividingBy: Self.frame)
  }

  var isIncreasing: Bool {
    return fromValue < toValue
  }

  /// The value at a time counted from the start of the animation.
  func valueAt(time: Double) -> Double {
    fatalError("A keyboard animation model provides its own curve.")
  }

  /// The time, counted from the start of the animation, at which the value is `value`.
  func timingAt(value: Double) -> Double {
    var lowerBound = 0.0
    // No keyboard animation lasts longer than a second.
    var upperBound = 1.0
    let tolerance = 0.00001
    var guess = 0.0
    while upperBound - lowerBound > tolerance {
      guess = (lowerBound + upperBound) / 2
      let current = valueAt(time: guess / speed)
      if (current < value && isIncreasing) || (current > value && !isIncreasing) {
        lowerBound = guess
      } else {
        upperBound = guess
      }
    }
    return guess / speed
  }
}
