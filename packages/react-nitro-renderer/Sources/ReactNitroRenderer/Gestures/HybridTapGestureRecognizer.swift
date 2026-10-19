//
//  HybridUITapGestureRecorgnizer.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 19.10.2026.
//

internal import NitroModulesAppleSwift
internal import UIKit

class HybridTapGestureRecognizer : HybridTapGestureRecognizerSpec, HybridGestureRecognizer {
  var gestureRecognizer: UITapGestureRecognizer = UITapGestureRecognizer()
  var onTap: any Callback<any HybridTapGestureRecognizerSpec, Void>? {
    didSet {
      let action = #selector(handleTap(_:))
      self.gestureRecognizer.addTarget(self, action: action)
    }
  }
  
  var numberOfTapsRequired: Double {
    get {
      return Double(gestureRecognizer.numberOfTapsRequired)
    }
    set {
      gestureRecognizer.numberOfTapsRequired = Int(newValue)
    }
  }
  
  var numberOfTouchesRequired: Double {
    get {
      return Double(gestureRecognizer.numberOfTouchesRequired)
    }
    set {
      gestureRecognizer.numberOfTouchesRequired = Int(newValue)
    }
  }
  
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

  
  @objc private func handleTap(_ recognizer: UITapGestureRecognizer) throws {
    try self.onTap?.callSync(self)
  }
}
