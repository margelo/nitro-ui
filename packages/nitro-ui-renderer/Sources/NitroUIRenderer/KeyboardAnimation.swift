internal import Foundation
internal import QuartzCore

/// A model of an animation UIKit moves the keyboard with: where the keyboard is at a given time.
/// The models come from react-native-keyboard-controller.
class KeyboardAnimation {
  let fromValue: Double
  let toValue: Double
  let speed: Double

  init(animation: any CAMediaTiming, fromValue: Double, toValue: Double) {
    self.fromValue = fromValue
    self.toValue = toValue
    speed = Double(animation.speed)
  }

  /// The value at a time counted from the start of the animation.
  func valueAt(time: Double) -> Double {
    fatalError("A keyboard animation model provides its own curve.")
  }
}
