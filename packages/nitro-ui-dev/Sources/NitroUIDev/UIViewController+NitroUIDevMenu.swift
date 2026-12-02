#if DEBUG
import UIKit

extension UIViewController {
  @objc func nitroUIDevMenu() {
    DevMenu.shared.toggle()
  }
}
#endif
