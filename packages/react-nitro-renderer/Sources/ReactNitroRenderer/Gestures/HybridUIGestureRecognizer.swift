//
//  HybridUIGestureRecognizer.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 19.10.2026.
//

public import UIKit

public protocol HybridUIGestureRecognizer {
  associatedtype Recognizer: UIGestureRecognizer
  var gestureRecognizer: Recognizer { get }
}
