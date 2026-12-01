#if DEBUG
import UIKit

extension UIViewController {
  @objc func nitroUIDevReload() {
    ErrorSheet.shared.onReload?()
  }
}
#endif
