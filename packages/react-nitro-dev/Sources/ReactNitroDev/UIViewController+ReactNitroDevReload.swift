#if DEBUG
import UIKit

extension UIViewController {
  @objc func reactNitroDevReload() {
    DevErrors.onReload?()
  }
}
#endif
