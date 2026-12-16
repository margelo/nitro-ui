internal import Foundation
internal import UIKit

/// A layer property that style props set. A keyboard transition animates it through the values of its keyframes, the
/// way it animates frames.
enum KeyboardLayerProperty: String {
  case opacity
  case transform
  case backgroundColor
  case cornerRadius
  case borderColor

  fileprivate var animationKey: String { "NitroUIKeyboard.\(rawValue)" }

  fileprivate func value(of layer: CALayer) -> LayerValue {
    switch self {
    case .opacity: return .number(CGFloat(layer.opacity))
    case .transform: return .transform(layer.transform)
    case .backgroundColor: return .color(layer.backgroundColor)
    case .cornerRadius: return .number(layer.cornerRadius)
    case .borderColor: return .color(layer.borderColor)
    }
  }
}

private enum LayerValue: Equatable {
  case number(CGFloat)
  case transform(CATransform3D)
  case color(CGColor?)

  static func == (lhs: LayerValue, rhs: LayerValue) -> Bool {
    switch (lhs, rhs) {
    case let (.number(lhs), .number(rhs)): return lhs == rhs
    case let (.transform(lhs), .transform(rhs)): return CATransform3DEqualToTransform(lhs, rhs)
    case let (.color(lhs), .color(rhs)): return lhs == rhs
    default: return false
    }
  }

  /// The value as a keyframe animation takes it. No color is a clear one.
  var keyframe: Any {
    switch self {
    case let .number(value): return NSNumber(value: Double(value))
    case let .transform(value): return NSValue(caTransform3D: value)
    case let .color(value): return value ?? UIColor.clear.cgColor
    }
  }
}

/// One keyboard transition, divided into keyframes when the transition starts.
/// JavaScript lays out and styles once per keyframe before the keyboard moves, and the frames and layer properties it
/// leaves play back as keyframe animations that the render server runs, so they stay with the keyboard without further
/// work on the main thread.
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
  /// Layer properties that JavaScript's style props gave a layer at each keyframe.
  private var styleRecordings: [StyleRecording.Key: StyleRecording] = [:]

  private final class Recording {
    weak var view: UIView?
    let startPosition: CGPoint
    let startSize: CGSize
    /// Whether the view got its first frame while the transition was recorded, so it has nowhere to come from.
    let isNew: Bool
    var positions: [Int: CGPoint] = [:]
    var sizes: [Int: CGSize] = [:]

    init(view: UIView, startPosition: CGPoint, startSize: CGSize, isNew: Bool) {
      self.view = view
      self.startPosition = startPosition
      self.startSize = startSize
      self.isNew = isNew
    }
  }

  private final class StyleRecording {
    struct Key: Hashable {
      let layer: ObjectIdentifier
      let property: KeyboardLayerProperty
    }

    weak var view: UIView?
    weak var layer: CALayer?
    let property: KeyboardLayerProperty
    let start: LayerValue
    var values: [Int: LayerValue] = [:]

    init(view: UIView, layer: CALayer, property: KeyboardLayerProperty, start: LayerValue) {
      self.view = view
      self.layer = layer
      self.property = property
      self.start = start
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
      guard let view = recording.view, view.window != nil, !recording.isNew else { continue }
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
    for recording in transition.styleRecordings.values {
      guard let view = recording.view, let layer = recording.layer, view.window != nil else { continue }
      // A keyframe that did not set the property keeps the value of the keyframe before it.
      var value = recording.start
      var values: [LayerValue] = []
      for index in transition.keyTimes.indices {
        value = recording.values[index] ?? value
        values.append(value)
      }
      transition.animate(layer, recording.property, values: values)
    }
  }

  /// Applies a layout frame to `view`. While a transition records, the frame becomes a keyframe's value.
  static func apply(to view: UIView, _ setFrame: () throws -> Void) throws {
    let layer = view.layer
    guard let transition = current, !transition.keyTimes.isEmpty else {
      try setFrame()
      // The keyboard moved without an animation: the path a view was on leads nowhere now.
      // Layout for another reason leaves a view on its path, which is relative to the frame it has.
      if current != nil {
        stopFollowing(layer)
      }
      return
    }
    let position = layer.position
    let size = layer.bounds.size
    // A view that still follows an earlier transition starts from where it is on screen.
    let isFollowing = CACurrentMediaTime() < followingUntil
      && (layer.animation(forKey: positionKey) != nil || layer.animation(forKey: sizeKey) != nil)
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
    // Layout outside the recording leaves the view on the path it was given, which is relative to the frame it has.
    guard let index = transition.recordingIndex else { return }
    let identifier = ObjectIdentifier(view)
    let recording = transition.recordings[identifier] ?? Recording(
      view: view,
      startPosition: shown?.position ?? position,
      startSize: shown?.bounds.size ?? size,
      // A layer that was never on screen has no presentation layer. One that was collapsed to nothing has, and it
      // grows from there.
      isNew: position == .zero && size == .zero && layer.presentation() == nil
    )
    transition.recordings[identifier] = recording
    recording.positions[index] = layer.position
    recording.sizes[index] = layer.bounds.size
  }

  /// Applies a style that sets `property` of `layer`, a layer of `view`. While a transition records, the property's
  /// value becomes a keyframe's value.
  static func apply(
    _ property: KeyboardLayerProperty, of layer: CALayer, in view: UIView, _ set: () throws -> Void
  ) rethrows {
    let now = CACurrentMediaTime()
    guard current != nil || now < followingUntil else {
      try set()
      return
    }
    let key = property.animationKey
    let isFollowing = now < followingUntil && layer.animation(forKey: key) != nil
    let value = property.value(of: layer)
    guard let transition = current, let index = transition.recordingIndex else {
      // Outside a recording the style is applied as usual. `view.animate()` may set it in the run loop turn of a
      // keyboard change, and with animations turned off its change would jump to the end.
      try set()
      // The style changed for another reason, or the keyboard moved without an animation:
      // the values the property was following no longer lead to it.
      let keyboardSnapped = current?.keyTimes.isEmpty == true
      if isFollowing, keyboardSnapped || property.value(of: layer) != value {
        layer.removeAnimation(forKey: key)
      }
      return
    }
    // A property that still follows an earlier transition starts from where it is on screen.
    let shown = isFollowing ? layer.presentation().map(property.value(of:)) : nil
    // The recording runs inside the keyboard's animation, where UIKit would add an animation of its own.
    // `UIView.performWithoutAnimation` does the same, but its closure cannot throw.
    let animationsEnabled = UIView.areAnimationsEnabled
    UIView.setAnimationsEnabled(false)
    defer { UIView.setAnimationsEnabled(animationsEnabled) }
    try set()
    let identifier = StyleRecording.Key(layer: ObjectIdentifier(layer), property: property)
    let recording = transition.styleRecordings[identifier]
      ?? StyleRecording(view: view, layer: layer, property: property, start: shown ?? value)
    transition.styleRecordings[identifier] = recording
    recording.values[index] = property.value(of: layer)
  }

  private static func stopFollowing(_ layer: CALayer) {
    layer.removeAnimation(forKey: positionKey)
    layer.removeAnimation(forKey: sizeKey)
  }

  /// Moves a layer through one frame per keyframe. Its model already holds the last of them.
  ///
  /// The animations add each keyframe's distance from that last frame to the layer's model, the way UIKit animates
  /// frames. When layout moves or resizes the layer for another reason while the keyboard moves, the layer takes the
  /// new frame at once and stays on the keyboard's path from there.
  private func animate(_ layer: CALayer, positions: [CGPoint], sizes: [CGSize]) {
    Self.stopFollowing(layer)
    let position = layer.position
    if positions.contains(where: { $0 != position }) {
      let values = positions.map { NSValue(cgPoint: CGPoint(x: $0.x - position.x, y: $0.y - position.y)) }
      let animation = keyframes(keyPath: "position", values: values)
      animation.isAdditive = true
      layer.add(animation, forKey: Self.positionKey)
    }
    let size = layer.bounds.size
    if sizes.contains(where: { $0 != size }) {
      let values = sizes.map { NSValue(cgSize: CGSize(width: $0.width - size.width, height: $0.height - size.height)) }
      let animation = keyframes(keyPath: "bounds.size", values: values)
      animation.isAdditive = true
      layer.add(animation, forKey: Self.sizeKey)
    }
  }

  /// Moves a layer property through one value per keyframe. Its model already holds the last of them.
  private func animate(_ layer: CALayer, _ property: KeyboardLayerProperty, values: [LayerValue]) {
    layer.removeAnimation(forKey: property.animationKey)
    let model = property.value(of: layer)
    guard values.contains(where: { $0 != model }) else { return }
    let animation = keyframes(keyPath: property.rawValue, values: values.map(\.keyframe))
    layer.add(animation, forKey: property.animationKey)
  }

  private func keyframes(keyPath: String, values: [Any]) -> CAKeyframeAnimation {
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
