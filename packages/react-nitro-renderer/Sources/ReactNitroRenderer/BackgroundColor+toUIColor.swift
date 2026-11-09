internal import UIKit

extension BackgroundColor {
  func toUIColor() throws -> UIColor {
    switch self {
    case .first(let value):
      return try UIColor(rgbaValue: value)
    case .second(let colors):
      let light = try UIColor(rgbaValue: colors.light)
      let dark = try UIColor(rgbaValue: colors.dark)
      return UIColor { traits in
        return traits.userInterfaceStyle == .dark ? dark : light
      }
    }
  }
}
