internal import NitroModules
internal import UIKit

extension UIColor {
  convenience init(rgbaValue: Double) throws {
    guard let rgba = UInt32(exactly: rgbaValue) else {
      throw RuntimeError("Invalid color \(rgbaValue): expected an integer between 0 and 0xffffffff in 0xRRGGBBAA format.")
    }
    self.init(rgba: rgba)
  }
}
