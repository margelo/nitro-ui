internal import UIKit

// Test doubles for the renderer types CustomImageView.swift references.
struct DropShadowOptions: Equatable { var offsetX: Double = 0 }

final class ImageShadowChain {
  let imageView = UIImageView()
  private(set) var root: UIView
  let options: [DropShadowOptions]
  init(_ options: [DropShadowOptions], bounds: CGRect) throws {
    self.options = options
    root = imageView
    imageView.frame = bounds
  }
}

protocol ShadowContentHost: UIView {
  var styledContent: UIView { get }
}

func transferShadowContentStyle(from source: UIView, to destination: UIView) {}

enum UIErrorHandler {
  static var errors: [Error] = []
  static func report(_ error: Error) { errors.append(error) }
}
