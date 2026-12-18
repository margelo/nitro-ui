//
//  UIImageOrientation+fromDegrees.swift
//  react-native-nitro-image
//
//  Created by Marc Rousavy on 11.06.25.
//

import UIKit
internal import NitroModules

extension UIImage.Orientation {
  private func rotated90CW() -> UIImage.Orientation {
    switch self {
      case .up:             return .right
      case .right:          return .down
      case .down:           return .left
      case .left:           return .up
      case .upMirrored:     return .rightMirrored
      case .rightMirrored:  return .downMirrored
      case .downMirrored:   return .leftMirrored
      case .leftMirrored:   return .upMirrored
      @unknown default:     return .right
    }
  }
  var horizontallyMirrored: UIImage.Orientation {
    switch self {
      case .up:             return .upMirrored
      case .upMirrored:     return .up
      case .down:           return .downMirrored
      case .downMirrored:   return .down
      case .left:           return .rightMirrored
      case .rightMirrored:  return .left
      case .right:          return .leftMirrored
      case .leftMirrored:   return .right
      @unknown default:     return .upMirrored
    }
  }
  func rotated(byRightAngles k: Int) -> UIImage.Orientation {
    let t = ((k % 4) + 4) % 4
    var o = self
    for _ in 0..<t { o = o.rotated90CW() }
    return o
  }
}
