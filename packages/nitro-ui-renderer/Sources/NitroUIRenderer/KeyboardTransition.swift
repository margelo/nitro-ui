internal import Foundation
internal import UIKit

/// One keyboard transition, divided into keyframes when the transition starts.
/// JavaScript lays out once per keyframe before the keyboard moves, and the frames it leaves play back as keyframe
/// animations that the render server runs, so they stay with the keyboard without further work on the main thread.
final class KeyboardTransition {
  private static var current: KeyboardTransition?
  /// Until when views may still carry animations of the last transition.
  private static var followingUntil: CFTimeInterval = 0
  private static let positionKey = "NitroUIKeyboardPosition"
  private static let sizeKey = "NitroUIKeyboardSize"
  private static let keyframesPerSecond = 120.0

  private let duration: CFTimeInterval
  /// Empty when the keyboard moved without an animation.
  private let keyTimes: [NSNumber]
  /// The keyframe whose layout is being recorded.
  private var recordingIndex: Int?
  /// Frames that JavaScript's layout gave a view at each keyframe.
  private var recordings: [ObjectIdentifier: Recording] = [:]

  private final class Recording {
    weak var view: UIView?
    let startPosition: CGPoint
    let startSize: CGSize
    var positions: [Int: CGPoint] = [:]
    var sizes: [Int: CGSize] = [:]

    init(view: UIView, startPosition: CGPoint, startSize: CGSize) {
      self.view = view
      self.startPosition = startPosition
      self.startSize = startSize
    }
  }

  private init(duration: CFTimeInterval, keyTimes: [NSNumber]) {
    self.duration = duration
    self.keyTimes = keyTimes
  }

  /// Opens a transition for the layout applied in this run loop turn.
  /// - Parameter duration: How long the keyboard still moves.
  static func begin(duration: CFTimeInterval) {
    guard duration > 0 else {
      snap()
      return
    }
    let count = max(2, Int((duration * keyframesPerSecond).rounded(.up)) + 1)
    let keyTimes = (0..<count).map { index in NSNumber(value: Double(index) / Double(count - 1)) }
    open(KeyboardTransition(duration: duration, keyTimes: keyTimes))
    followingUntil = max(followingUntil, CACurrentMediaTime() + duration)
  }

  /// The keyboard moved without an animation: views that still follow an earlier transition stop where layout
  /// puts them.
  static func snap() {
    open(KeyboardTransition(duration: 0, keyTimes: []))
  }

  private static func open(_ transition: KeyboardTransition) {
    current = transition
    // Layout that answers the keyboard is applied before this turn ends, also when React commits it late.
    DispatchQueue.main.async {
      if current === transition { current = nil }
    }
  }

  /// Calls `layout` once per keyframe with the time of that keyframe, counted from the start of the transition.
  /// Frames that are set meanwhile become that keyframe's values instead of being shown, so JavaScript can decide
  /// where a view is at each point of the keyboard's path.
  static func record(_ layout: (CFTimeInterval) -> Void) {
    guard let transition = current, !transition.keyTimes.isEmpty else { return }
    for (index, keyTime) in transition.keyTimes.enumerated() {
      transition.recordingIndex = index
      layout(keyTime.doubleValue * transition.duration)
    }
    transition.recordingIndex = nil
    for recording in transition.recordings.values {
      guard let view = recording.view, view.window != nil, recording.startSize != .zero else { continue }
      // A keyframe that did not move the view keeps the frame of the keyframe before it.
      var position = recording.startPosition
      var size = recording.startSize
      var positions: [CGPoint] = []
      var sizes: [CGSize] = []
      for index in transition.keyTimes.indices {
        position = recording.positions[index] ?? position
        size = recording.sizes[index] ?? size
        positions.append(position)
        sizes.append(size)
      }
      transition.animate(view.layer, positions: positions, sizes: sizes)
    }
  }

  /// Applies a layout frame to `view`. While a transition records, the frame becomes a keyframe's value.
  static func apply(to view: UIView, _ setFrame: () throws -> Void) throws {
    let layer = view.layer
    let isFollowing = CACurrentMediaTime() < followingUntil
      && (layer.animation(forKey: positionKey) != nil || layer.animation(forKey: sizeKey) != nil)
    let position = layer.position
    let size = layer.bounds.size
    guard let transition = current, !transition.keyTimes.isEmpty else {
      try setFrame()
      // Layout moved the view for another reason, or the keyboard moved without an animation:
      // the path the view was on no longer leads to its frame.
      if isFollowing, current != nil || layer.position != position || layer.bounds.size != size {
        stopFollowing(layer)
      }
      return
    }
    // A view that still follows an earlier transition starts from where it is on screen.
    let shown = isFollowing ? layer.presentation() : nil
    var failure: (any Error)?
    // UIKit would otherwise add its own animation when this runs inside the keyboard's animation.
    UIView.performWithoutAnimation {
      do {
        try setFrame()
      } catch {
        failure = error
      }
    }
    if let failure { throw failure }
    guard let index = transition.recordingIndex else {
      // Layout outside the recording moved the view away from the path it was given.
      if isFollowing, layer.position != position || layer.bounds.size != size {
        stopFollowing(layer)
      }
      return
    }
    let identifier = ObjectIdentifier(view)
    let recording = transition.recordings[identifier]
      ?? Recording(view: view, startPosition: shown?.position ?? position, startSize: shown?.bounds.size ?? size)
    transition.recordings[identifier] = recording
    recording.positions[index] = layer.position
    recording.sizes[index] = layer.bounds.size
  }

  private static func stopFollowing(_ layer: CALayer) {
    layer.removeAnimation(forKey: positionKey)
    layer.removeAnimation(forKey: sizeKey)
  }

  /// Moves a layer through one frame per keyframe. Its model already holds the last of them.
  private func animate(_ layer: CALayer, positions: [CGPoint], sizes: [CGSize]) {
    Self.stopFollowing(layer)
    if positions.contains(where: { $0 != layer.position }) {
      let values = positions.map { NSValue(cgPoint: $0) }
      layer.add(keyframes(keyPath: "position", values: values), forKey: Self.positionKey)
    }
    if sizes.contains(where: { $0 != layer.bounds.size }) {
      let values = sizes.map { NSValue(cgSize: $0) }
      layer.add(keyframes(keyPath: "bounds.size", values: values), forKey: Self.sizeKey)
    }
  }

  private func keyframes(keyPath: String, values: [NSValue]) -> CAKeyframeAnimation {
    let animation = CAKeyframeAnimation(keyPath: keyPath)
    animation.values = values
    animation.keyTimes = keyTimes
    animation.duration = duration
    animation.calculationMode = .linear
    // UIKit gives the keyboard's own animations this timing function, and Core Animation resolves it only to about
    // a millisecond. With the same function over the same duration these keyframes get the same error in every
    // frame and stay in step with the keyboard.
    animation.timingFunction = CAMediaTimingFunction(name: .linear)
    return animation
  }
}
