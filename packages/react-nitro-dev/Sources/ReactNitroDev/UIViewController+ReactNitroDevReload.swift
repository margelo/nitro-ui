#if DEBUG
import UIKit

extension UIViewController {
  @objc func reactNitroDevReload() {
    ErrorSheet.shared.onReload?()
  }
}
#endif
