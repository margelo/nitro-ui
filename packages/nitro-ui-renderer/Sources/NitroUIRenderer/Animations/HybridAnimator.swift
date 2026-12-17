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

  init(animator: UIViewPropertyAnimator) throws {
    self.animator = animator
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
    guard let delay = afterDelay else {
      animator.startAnimation()
      return
    }
    animator.startAnimation(afterDelay: delay)
  }

  func pauseAnimation() throws {
    animator.pauseAnimation()
  }

  func stopAnimation(withoutFinishing: Bool?) throws {
    let withoutFinishing = withoutFinishing ?? false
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
