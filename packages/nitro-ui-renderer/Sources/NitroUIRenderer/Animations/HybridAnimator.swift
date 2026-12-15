//
//  HybridAnimator.swift
//  NitroUIRenderer
//
//  Created by Hanno Gödecke on 21.10.2026.
//

internal import NitroModules
import UIKit

class HybridAnimator : HybridAnimatorSpec {
  var animator: UIViewPropertyAnimator
  private let completions = AnimatorCompletions()
  private let loop: AnimationLoop?

  init(animator: UIViewPropertyAnimator, repetition: AnimationRepetition = .once) throws {
    self.animator = animator
    loop = repetition.repeats ? AnimationLoop(animator: animator, repetition: repetition) : nil
    try super.init()
    // UIKit runs this when the animation reaches its end, and when `finishAnimation(at:)` finishes a stopped one.
    // It captures the completions rather than `self`, so they still run after JavaScript releases this animator
    // while UIKit keeps the animation running.
    let completions = completions
    animator.addCompletion { position in
      completions.complete(finished: !completions.isStopping && position == .end)
    }
  }

  func startAnimation(afterDelay: Double?) throws {
    loop?.isPausedByCaller = false
    guard let delay = afterDelay else {
      animator.startAnimation()
      return
    }
    animator.startAnimation(afterDelay: delay)
  }

  func pauseAnimation() throws {
    loop?.isPausedByCaller = true
    animator.pauseAnimation()
  }

  func stopAnimation(withoutFinishing: Bool?) throws {
    let withoutFinishing = withoutFinishing ?? false
    loop?.end()
    completions.isStopping = true
    animator.stopAnimation(withoutFinishing)
    // UIKit leaves an animator stopped this way in `.stopped` until `finishAnimation(at:)`. Finishing at the end
    // applies the end values, as Android does when it stops.
    if !withoutFinishing && animator.state == .stopped {
      animator.finishAnimation(at: .end)
    }
    // UIKit skips its completions when stopping with `withoutFinishing`.
    completions.complete(finished: false)
  }

  func addCompletion(completion: any Callback<(/* finished */ Bool), Void>) throws {
    completions.add(completion)
  }

  func dispose() {
    // The runtime may be going away, so the completions must not call into JavaScript.
    completions.discard()
  }
}

/// How often an animation plays, from `AnimationOptions`.
struct AnimationRepetition {
  static let once = AnimationRepetition(count: 1, autoreverses: false)

  let count: Double
  let autoreverses: Bool

  var repeats: Bool { count != 1 || autoreverses }

  private init(count: Double, autoreverses: Bool) {
    self.count = count
    self.autoreverses = autoreverses
  }

  init(_ options: AnimationOptions?) throws {
    let count = options?.repeatCount ?? 1
    // Android counts plays in an Int32, so both platforms take the same counts.
    let limit = Int32.max
    let whole = count >= 1 && count <= Double(limit) && count.rounded() == count
    guard count == .infinity || whole else {
      throw RuntimeError("repeatCount must be a whole number from 1 to \(limit), or Infinity, but was \(count).")
    }
    self.init(count: count, autoreverses: options?.autoreverses ?? false)
  }
}

/// Plays a property animator's animations `count` times.
///
/// `UIViewPropertyAnimator` has no repeat count, and `UIView.modifyAnimations(withRepeatCount:autoreverses:)` repeats
/// the layer animations while the animator still completes after one play. With `pausesOnCompletion`, the animator
/// pauses at the end of each play instead, and observing `isRunning` is how UIKit reports that. The loop then plays
/// the animator again, backwards for `autoreverses`, and finishes it at the end after the last play. Like UIKit, the
/// views end at the values the changes set.
///
/// The observation keeps the loop alive until the animation ends or is stopped, also when JavaScript releases the
/// animator, as UIKit keeps a running animator alive.
private final class AnimationLoop {
  private let animator: UIViewPropertyAnimator
  private let autoreverses: Bool
  private var playsLeft: Double
  private var observation: NSKeyValueObservation?
  var isPausedByCaller = false

  init(animator: UIViewPropertyAnimator, repetition: AnimationRepetition) {
    self.animator = animator
    autoreverses = repetition.autoreverses
    playsLeft = repetition.count - 1
    animator.pausesOnCompletion = true
    observation = animator.observe(\.isRunning) { [self] _, _ in
      playEnded()
    }
  }

  private func playEnded() {
    // `isRunning` also turns false when the caller pauses or stops the animator.
    guard !animator.isRunning, !isPausedByCaller, animator.state == .active else { return }
    guard playsLeft > 0 else {
      end()
      animator.stopAnimation(false)
      animator.finishAnimation(at: .end)
      return
    }
    playsLeft -= 1
    if autoreverses {
      animator.isReversed.toggle()
    } else {
      animator.fractionComplete = 0
    }
    animator.startAnimation()
  }

  /// Stops looping. Releases the observation, which holds this loop.
  func end() {
    observation?.invalidate()
    observation = nil
    animator.pausesOnCompletion = false
  }
}

/// The completions of one animator. They run once, when the animation ends or is stopped.
private final class AnimatorCompletions {
  private var pending: [any Callback<(Bool), Void>] = []
  /// Whether the animation ran to the end, once it has ended.
  private var result: Bool?
  var isStopping = false

  func add(_ completion: any Callback<(Bool), Void>) {
    guard let result else {
      pending.append(completion)
      return
    }
    call(completion, finished: result)
  }

  func complete(finished: Bool) {
    guard result == nil else { return }
    result = finished
    let current = pending
    pending = []
    for completion in current {
      call(completion, finished: finished)
    }
  }

  func discard() {
    pending = []
    result = false
  }

  private func call(_ completion: any Callback<(Bool), Void>, finished: Bool) {
    do {
      try completion.callSync(finished)
    } catch {
      UIErrorHandler.report(error)
    }
  }
}
