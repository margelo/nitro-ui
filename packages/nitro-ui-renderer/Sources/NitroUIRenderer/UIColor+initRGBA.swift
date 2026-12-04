public import UIKit

extension UIColor {
  public convenience init(rgba: UInt32) {
    self.init(red: CGFloat((rgba >> 24) & 0xff) / 255,
              green: CGFloat((rgba >> 16) & 0xff) / 255,
              blue: CGFloat((rgba >> 8) & 0xff) / 255,
              alpha: CGFloat(rgba & 0xff) / 255)
  }
}
