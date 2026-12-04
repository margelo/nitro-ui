#if DEBUG
import UIKit

extension UIScreen {
  var displayCornerRadius: CGFloat {
    // Private UIKit property, also used by https://github.com/kylebshr/ScreenCorners.
    let key = "_displayCornerRadius"
    guard responds(to: NSSelectorFromString(key)) else { return 0 }
    return value(forKey: key) as? CGFloat ?? 0
  }
}
#endif
