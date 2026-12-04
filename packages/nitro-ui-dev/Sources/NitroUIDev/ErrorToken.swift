#if DEBUG
import UIKit

struct ErrorToken: Decodable {
  let text: String
  let light: UInt32
  let dark: UInt32

  var color: UIColor {
    UIColor { traits in
      let rgb = traits.userInterfaceStyle == .dark ? dark : light
      return UIColor(
        red: CGFloat((rgb >> 16) & 255) / 255,
        green: CGFloat((rgb >> 8) & 255) / 255,
        blue: CGFloat(rgb & 255) / 255,
        alpha: 1
      )
    }
  }
}
#endif
