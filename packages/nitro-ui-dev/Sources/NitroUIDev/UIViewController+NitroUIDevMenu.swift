#if DEBUG
import UIKit

extension UIViewController {
  @objc func nitroUIDevMenu() {
    DevMenu.shared.toggle()
  }

  @objc func nitroUIDevWidgetPreview() {
    DevMenu.shared.openWidgetPreview()
  }
}
#endif
