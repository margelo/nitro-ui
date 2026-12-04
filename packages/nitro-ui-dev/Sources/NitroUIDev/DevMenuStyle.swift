#if DEBUG
import UIKit

@MainActor
enum DevMenuStyle {
  static let cornerRadius: CGFloat = 16
  static let iconSize: CGFloat = 16
  static let iconColor = UIColor.secondaryLabel
  static let textColor = UIColor { traits in
    UIColor(white: traits.userInterfaceStyle == .dark ? 0.9 : 0.18, alpha: 1)
  }
  static let rowColor = UIColor { traits in
    if traits.userInterfaceStyle == .dark {
      return UIColor(white: 0.16, alpha: 1)
    }
    return UIColor(red: 0.95, green: 0.95, blue: 0.97, alpha: 1)
  }

  static var font: UIFont {
    UIFontMetrics(forTextStyle: .body).scaledFont(for: .systemFont(ofSize: 16, weight: .regular))
  }
}
#endif
