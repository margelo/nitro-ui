//
//  HybridGestureRecognizer.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 19.10.2026.
//

public import UIKit

public protocol HybridGestureRecognizer: AnyObject {
  associatedtype Recognizer: UIGestureRecognizer
  var gestureRecognizer: Recognizer { get }
  
  var numberOfTouches: Double { get }
  var isEnabled: Bool { get set }
  var state: GestureRecognizerState { get }
}

extension HybridGestureRecognizer {
  var numberOfTouches: Double {
    get {
      return Double(gestureRecognizer.numberOfTouches)
    }
  }
  
  var isEnabled: Bool {
    get {
      return gestureRecognizer.isEnabled
    }
    set {
      gestureRecognizer.isEnabled = newValue
    }
  }
  
  var state: GestureRecognizerState {
    get {
      return GestureRecognizerState(gestureRecognizer.state)
    }
  }
}
