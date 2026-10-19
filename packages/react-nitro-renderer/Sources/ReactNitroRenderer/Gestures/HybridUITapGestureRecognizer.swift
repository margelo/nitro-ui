//
//  HybridUITapGestureRecorgnizer.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 19.10.2026.
//

internal import NitroModulesAppleSwift
internal import UIKit

class HybridUITapGestureRecognizer : HybridUITapGestureRecognizerSpec, HybridUIGestureRecognizer {
  typealias HandleTap = Callback_void_ReactNitroRenderer__HybridUITapGestureRecognizerSpec_cxx;
  
  var gestureRecognizer: UITapGestureRecognizer = UITapGestureRecognizer()
  let handleTap: HandleTap
  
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
  
  var state: UIGestureRecognizerState {
    get {
      return UIGestureRecognizerState(gestureRecognizer.state)
    }
  }
  
  var view: (any HybridViewSpec)? {
    get {
      // TODO: Laurids laurids laurids
      return nil
    }
  }
  
  init(handleTap: HandleTap) {
    self.handleTap = handleTap;
    super.init()
    let action = #selector(handleTap(_:))
    self.gestureRecognizer.addTarget(self, action: action)
  }
  
  @objc private func handleTap(_ recognizer: UITapGestureRecognizer) throws {
    // TODO: not sure if passing self here like this is cool lol
    try self.handleTap.callSync(self);
  }
}
