//
//  HybridTapGestureRecorgnizer.swift
//  NitroUIRenderer
//
//  Created by Hanno Gödecke on 19.10.2026.
//

internal import NitroModules
internal import UIKit

final class HybridTapGestureRecognizer : HybridTapGestureRecognizerSpec, HybridGestureRecognizer {
  var gestureRecognizer: UITapGestureRecognizer = UITapGestureRecognizer()
  weak var owner: (any HybridViewSpec)?
  var onTap: any Callback<(any HybridTapGestureRecognizerSpec, any HybridViewSpec), Void>?
  
  override init() throws {
    try super.init()
    let action = #selector(handleTap(_:))
    self.gestureRecognizer.addTarget(self, action: action)
  }

  func dispose() {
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
  
  @objc private func handleTap(_ recognizer: UITapGestureRecognizer) throws {
    guard let owner else { return }
    try onTap?.callSync((self, owner))
  }
}
