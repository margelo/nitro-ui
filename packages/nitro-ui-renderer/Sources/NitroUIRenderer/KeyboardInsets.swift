internal import Foundation
internal import NitroModules
internal import UIKit

// Reports the system keyboard guide's frame in the controller's local coordinate space.
// UIKit moves the guide to its final frame once per keyboard transition and animates it there.
// That animation says where the keyboard is at every moment of the transition. Height listeners get the whole path
// before the transition starts, so the layout that answers them is animated once. Inset listeners follow the path
// on every frame.
final class KeyboardInsets: NSObject {
  private weak var root: UIView?
  // Constrained to the guide. It makes the controller's view lay out when the guide moves, and carries the
  // animations UIKit gives the guide.
  private let marker = UIView()
  private var insetListeners: [UUID: (Double) -> Void] = [:]
  private var heightListeners: [UUID: (Double, Double) -> Void] = [:]
  /// Where the guide rests, as of the last layout.
  private var lastInset = 0.0
  private var lastHeight = 0.0
  /// The inset last passed to listeners. It trails `lastInset` while the keyboard moves.
  private var reportedInset = 0.0
  /// When the keyboard's path was last read, and how long the transaction of that turn then took to start.
  private var pathReadAt: CFTimeInterval = 0
  private var commitDelay: CFTimeInterval = 0
  /// The transition the display link follows.
  private var followed: Followed?
  private var displayLink: CADisplayLink?
  private lazy var frameTarget = FrameTarget(observer: self)

  /// The keyboard's motion during one transition.
  private struct Path {
    let duration: CFTimeInterval
    /// The keyboard's top edge in the root view's coordinates, at a time counted from the start of the transition.
    let top: (CFTimeInterval) -> CGFloat
    /// The guide's way from where it is now to where it rests, along the animation UIKit added last.
    let guide: KeyboardAnimation
    /// The inset for a position of the guide.
    let inset: (CGFloat) -> Double
  }

  /// One of the animations UIKit runs on the guide.
  private struct Step {
    var start: CFTimeInterval
    let duration: CFTimeInterval
    let animation: CABasicAnimation
    /// How far the guide was from its resting place when the animation started.
    let offset: CGFloat
    /// How much of `offset` is left at a time counted from `start`.
    let remaining: KeyboardAnimation
  }

  /// What the display link needs to follow the keyboard through one transition.
  private struct Followed {
    let guide: KeyboardAnimation
    let inset: (CGFloat) -> Double
    /// Where the guide was on screen at the last frame.
    var shownGuide: CGFloat?
  }

  // The display link retains its target.
  private final class FrameTarget: NSObject {
    private weak var observer: KeyboardInsets?

    init(observer: KeyboardInsets) {
      self.observer = observer
    }

    @objc func tick(_ link: CADisplayLink) {
      guard let observer else {
        link.invalidate()
        return
      }
      observer.tick(link)
    }
  }

  init(root: UIView) {
    self.root = root
    super.init()
  }

  private var isObserved: Bool {
    return !insetListeners.isEmpty || !heightListeners.isEmpty
  }

  var inset: Double {
    return isObserved ? reportedInset : measure().inset
  }

  var height: Double {
    return isObserved ? lastHeight : measure().height
  }

  private func measure() -> (inset: Double, height: Double) {
    guard let root, root.window != nil else { return (0, 0) }
    let frame = root.keyboardLayoutGuide.layoutFrame
    guard frame.width > 0 else { return (0, 0) }
    let inset = max(0, root.bounds.maxY - root.safeAreaInsets.bottom - frame.minY)
    // While the keyboard is away the guide rests on the safe area.
    let height = inset > 0 ? root.bounds.maxY - frame.minY : 0
    return (inset, height)
  }

  func addInsetListener(_ listener: @escaping (Double) -> Void) -> ListenerSubscription {
    observe()
    let id = UUID()
    insetListeners[id] = listener
    return ListenerSubscription(remove: .native { [weak self] in
      self?.insetListeners.removeValue(forKey: id)
      self?.stopObservingIfUnused()
    })
  }

  func addHeightListener(_ listener: @escaping (Double, Double) -> Void) -> ListenerSubscription {
    observe()
    let id = UUID()
    heightListeners[id] = listener
    return ListenerSubscription(remove: .native { [weak self] in
      self?.heightListeners.removeValue(forKey: id)
      self?.stopObservingIfUnused()
    })
  }

  private func observe() {
    guard !isObserved, let root else { return }
    marker.isUserInteractionEnabled = false
    marker.isAccessibilityElement = false
    marker.translatesAutoresizingMaskIntoConstraints = false
    root.addSubview(marker)
    NSLayoutConstraint.activate([
      marker.leadingAnchor.constraint(equalTo: root.leadingAnchor),
      marker.topAnchor.constraint(equalTo: root.keyboardLayoutGuide.topAnchor),
      marker.widthAnchor.constraint(equalToConstant: 0),
      marker.heightAnchor.constraint(equalToConstant: 0),
    ])
    root.layoutIfNeeded()
    (lastInset, lastHeight) = measure()
    reportedInset = lastInset
  }

  private func stopObservingIfUnused() {
    if insetListeners.isEmpty {
      // Nobody is left to follow the keyboard for.
      stopFollowing()
      reportedInset = lastInset
    }
    if !isObserved {
      marker.removeFromSuperview()
    }
  }

  /// Called after the controller's view lays out.
  func emit() {
    guard isObserved else { return }
    let next = measure()
    guard next.inset != lastInset || next.height != lastHeight else { return }
    lastInset = next.inset
    lastHeight = next.height
    let path = readPath()
    let heights = Array(heightListeners.values)
    if let path, let root, !heights.isEmpty {
      // Each round lays out for one keyframe, and the frames it leaves become that keyframe's values.
      let bottom = root.bounds.maxY
      KeyboardTransition.record { time in
        let height = time < path.duration ? max(0, bottom - path.top(time)) : next.height
        for listener in heights { listener(height, next.height) }
      }
    } else {
      for listener in heights { listener(next.height, next.height) }
    }
    if let path, !insetListeners.isEmpty {
      follow(path)
    } else {
      stopFollowing()
      report(inset: next.inset)
    }
  }

  private func report(inset: Double) {
    guard inset != reportedInset else { return }
    reportedInset = inset
    let listeners = Array(insetListeners.values)
    for listener in listeners { listener(inset) }
  }

  private func follow(_ path: Path) {
    followed = Followed(guide: path.guide, inset: path.inset)
    guard displayLink == nil else { return }
    let link = CADisplayLink(target: frameTarget, selector: #selector(FrameTarget.tick(_:)))
    link.preferredFrameRateRange = CAFrameRateRange(minimum: 60, maximum: 120, preferred: 120)
    link.add(to: .main, forMode: .common)
    displayLink = link
  }

  private func stopFollowing() {
    followed = nil
    displayLink?.invalidate()
    displayLink = nil
  }

  /// Reports the inset for the frame that is being produced.
  private func tick(_ link: CADisplayLink) {
    guard var current = followed, let shown = marker.layer.presentation(),
          marker.layer.animationKeys()?.isEmpty == false else {
      // The guide has come to rest.
      stopFollowing()
      report(inset: lastInset)
      return
    }
    let shownGuide = shown.position.y
    guard shownGuide != current.shownGuide else { return }
    current.shownGuide = shownGuide
    followed = current

    let guide = current.guide
    let time = guide.timingAt(value: Double(shownGuide))
    #if targetEnvironment(simulator)
    // The simulator does not space its frames evenly. How long the animation took to start is a closer estimate
    // of the distance to the next frame than a fixed interval.
    let ahead = guide.diff
    #else
    // The position on screen is one frame old, and the value is for the frame after this one.
    let ahead = link.duration * 2
    #endif
    let predicted = guide.valueAt(time: time + ahead)
    // The prediction never falls behind what is already on screen.
    let position = guide.isIncreasing ? max(predicted, Double(shownGuide)) : min(predicted, Double(shownGuide))
    report(inset: current.inset(CGFloat(position)))
  }

  /// Reads the keyboard's path from the animations UIKit gave the guide, and opens a transition along it.
  /// Returns nil when UIKit does not animate the change.
  private func readPath() -> Path? {
    guard let root, let window = root.window else { return nil }
    let layer = marker.layer
    let keys = layer.animationKeys() ?? []
    guard UIView.areAnimationsEnabled, UIView.inheritedAnimationDuration > 0, !keys.isEmpty else {
      KeyboardTransition.snap()
      return nil
    }
    // The animations' begin times are on the layer's clock, which an ancestor can shift against the media time.
    let now = layer.convertTime(CACurrentMediaTime(), from: nil)
    // UIKit animates the guide additively and stacks a new animation on those that still run.
    // Each one holds how far its start is from its end and lets that distance fade out.
    var steps: [Step] = []
    for key in keys {
      guard let animation = layer.animation(forKey: key) as? CABasicAnimation, animation.isAdditive,
            let offset = (animation.fromValue as? NSValue)?.cgPointValue else {
        KeyboardTransition.snap()
        return nil
      }
      let remaining = Self.model(of: animation, fromValue: Double(offset.y), toValue: 0, timestamp: now)
      let step = Step(start: animation.beginTime, duration: animation.duration, animation: animation,
                      offset: offset.y, remaining: remaining)
      steps.append(step)
    }
    // An animation that is not committed yet has no begin time: it starts with this turn's transaction.
    // Animations that already run keep running until then, for about as long as the last one took to start.
    let lastStart = steps.map { $0.start }.max() ?? 0
    if lastStart > pathReadAt, lastStart - pathReadAt < 0.1 {
      commitDelay = lastStart - pathReadAt
    }
    pathReadAt = now
    let origin = now + commitDelay
    for index in steps.indices where steps[index].start == 0 {
      steps[index].start = origin
    }
    steps.sort { $0.start < $1.start }
    guard let newest = steps.last else { return nil }

    let safeLine = root.bounds.maxY - root.safeAreaInsets.bottom
    let screenBottom = root.convert(CGPoint(x: 0, y: window.bounds.maxY), from: window).y
    let guideEnd = root.keyboardLayoutGuide.layoutFrame.minY
    // The guide never goes below the safe area: while the keyboard is away it rests there, and the keyboard's own
    // edge is at the screen's. Between that rest and the place where the keyboard is shown the two move in step.
    var rests = [guideEnd]
    for step in steps.reversed() {
      rests.append((rests.last ?? guideEnd) + step.offset)
    }
    let shownTop = rests.first { abs($0 - safeLine) >= 0.5 }
    let hides = rests.contains { abs($0 - safeLine) < 0.5 }
    let stretch = hides ? shownTop.map { (screenBottom - $0) / (safeLine - $0) } ?? 1 : 1
    let keyboardTop: (CGFloat) -> CGFloat = { guide in
      guard let shownTop else { return guide }
      return shownTop + (guide - shownTop) * stretch
    }
    let guide: (CFTimeInterval) -> CGFloat = { time in
      var position = guideEnd
      for step in steps {
        let elapsed = origin + time - step.start
        if elapsed < step.duration {
          position += CGFloat(step.remaining.valueAt(time: elapsed))
        }
      }
      return position
    }
    let duration = steps.map { $0.start + $0.duration - origin }.max() ?? 0
    KeyboardTransition.begin(duration: duration)
    guard duration > 0 else { return nil }
    return Path(
      duration: duration,
      top: { time in keyboardTop(guide(time)) },
      guide: Self.model(of: newest.animation, fromValue: Double(guide(0)), toValue: Double(guideEnd), timestamp: now),
      inset: { guide in Double(max(0, safeLine - keyboardTop(guide))) }
    )
  }

  private static func model(
    of animation: CABasicAnimation, fromValue: Double, toValue: Double, timestamp: CFTimeInterval
  ) -> KeyboardAnimation {
    if let spring = animation as? CASpringAnimation {
      return SpringAnimation(animation: spring, fromValue: fromValue, toValue: toValue, timestamp: timestamp)
    }
    return TimingAnimation(animation: animation, fromValue: fromValue, toValue: toValue, timestamp: timestamp)
  }
}
