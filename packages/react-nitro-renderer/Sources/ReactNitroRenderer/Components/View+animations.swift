//
//  View+animations.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 21.10.2026.
//

import UIKit
internal import NitroModulesAppleSwift
internal import NitroModulesCxx

extension View where Self: HybridViewSpec {
  func animate(duration: Double, curve: AnimationCurve, animations: any NitroModulesAppleSwift.Callback<(), Void>) throws {
    let uiCurve = curve.toUIAnimationCurve()
    let animator = UIViewPropertyAnimator(duration: duration, curve: uiCurve) {
      do {
        try animations.callSync()
      } catch {
        let cppError = error.toCpp()
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, cppError)
      }
    }
    // TODO: return the animator as control object back to JS
    animator.startAnimation()
  }
}
