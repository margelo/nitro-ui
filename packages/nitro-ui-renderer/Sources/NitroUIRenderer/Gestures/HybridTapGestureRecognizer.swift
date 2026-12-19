//
//  HybridTapGestureRecorgnizer.swift
//  NitroUIRenderer
//
//  Created by Hanno Gödecke on 19.10.2026.
//

internal import NitroModules
internal import UIKit

final class HybridTapGestureRecognizer : HybridTapGestureRecognizerSpec, HybridGestureRecognizer, DelegatedGestureRecognizer {
  var gestureRecognizer: UITapGestureRecognizer = UITapGestureRecognizer()
  private lazy var recognitionDelegate = GestureRecognizerDelegate(self)
  weak var owner: (any HybridViewSpec)?
  var gestureRecognizerShouldBegin: (any Callback<(any HybridTapGestureRecognizerSpec, any HybridViewSpec), Bool>)?
  var shouldRecognizeSimultaneouslyWith: (any Callback<(any HybridTapGestureRecognizerSpec, any HybridGestureRecognizerSpec), Bool>)?
  var shouldRequireFailureOf: (any Callback<(any HybridTapGestureRecognizerSpec, any HybridGestureRecognizerSpec), Bool>)?
  var shouldBeRequiredToFailBy: (any Callback<(any HybridTapGestureRecognizerSpec, any HybridGestureRecognizerSpec), Bool>)?
  var spec: any HybridTapGestureRecognizerSpec { self }
  var onTap: any Callback<(any HybridTapGestureRecognizerSpec, any HybridViewSpec), Void>?
  
  override init() throws {
    try super.init()
    gestureRecognizer.delegate = recognitionDelegate
    let action = #selector(handleTap(_:))
    self.gestureRecognizer.addTarget(self, action: action)
  }

  func dispose() {
    gestureRecognizerShouldBegin = nil
    shouldRecognizeSimultaneouslyWith = nil
    shouldRequireFailureOf = nil
    shouldBeRequiredToFailBy = nil
    onTap = nil
    disposeGestureRecognizer()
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
  
  // UIKit calls the action with only the recognizer. A throwing @objc method also takes an error
  // pointer, which UIKit never passes, so report the error instead of throwing it.
  @objc private func handleTap(_ recognizer: UITapGestureRecognizer) {
    guard let owner else { return }
    do {
      try onTap?.callSync((self, owner))
    } catch {
      UIErrorHandler.report(error)
    }
  }
}
