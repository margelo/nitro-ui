#if DEBUG
import UIKit

extension UIViewController {
  @objc func reactNitroDevMenu() {
    DevMenu.shared.toggle()
  }
}
#endif
