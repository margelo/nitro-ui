//
//  View+animations.swift
//  NitroUIRenderer
//
//  Created by Hanno Gödecke on 21.10.2026.
//

import UIKit
public import NitroModules

public extension View where Self: HybridViewSpec {
  func animate(duration: Double, curve: AnimationCurve, animations: any NitroModules.Callback<(), Void>, options: AnimationOptions?) throws -> any HybridAnimatorSpec {
    let repetition = try AnimationRepetition(options)
    let uiCurve = curve.toUIAnimationCurve()
    let animator = UIViewPropertyAnimator(duration: duration, curve: uiCurve) {
      do {
        try animations.callSync()
      } catch {
        UIErrorHandler.report(error)
      }
    }
    
    return try HybridAnimator(animator: animator, repetition: repetition)
  }
  
  func animateSpring(duration: Double, dampingRatio: Double, animations: any NitroModules.Callback<(), Void>) throws -> any HybridAnimatorSpec {
    let animator = UIViewPropertyAnimator(duration: duration, dampingRatio: dampingRatio) {
      do {
        try animations.callSync()
      } catch {
        UIErrorHandler.report(error)
      }
    }
    
    return try HybridAnimator(animator: animator)
  }
}
