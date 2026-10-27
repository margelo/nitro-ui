//
//  View+animations.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 21.10.2026.
//

import UIKit
public import NitroModules
internal import NitroModulesCxx

public extension View where Self: HybridViewSpec {
  func animate(duration: Double, curve: AnimationCurve, animations: any NitroModules.Callback<(), Void>) throws -> any HybridAnimatorSpec {
    let uiCurve = curve.toUIAnimationCurve()
    let animator = UIViewPropertyAnimator(duration: duration, curve: uiCurve) {
      do {
        try animations.callSync()
      } catch {
        let cppError = error.toCpp()
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, cppError)
      }
    }
    
    return try HybridAnimator(animator: animator)
  }
  
  func animateSpring(duration: Double, dampingRatio: Double, animations: any NitroModules.Callback<(), Void>) throws -> any HybridAnimatorSpec {
    let animator = UIViewPropertyAnimator(duration: duration, dampingRatio: dampingRatio) {
      do {
        try animations.callSync()
      } catch {
        let cppError = error.toCpp()
        margelo.nitro.GlobalErrorHandler.reportError(.UICallback, cppError)
      }
    }
    
    return try HybridAnimator(animator: animator)
  }
}
