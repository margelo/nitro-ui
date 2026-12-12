internal import UIKit

final class NavigationSharedElementView: UIView {
  var sharedElementId: String?

  static func findElement(in root: UIView, id: String) -> UIView? {
    if root.isHidden { return nil }
    if let marker = root as? NavigationSharedElementView, marker.sharedElementId == id {
      // When the user drags to dismiss, UIKit adds its own subview after the child.
      guard let child = marker.subviews.first else { return nil }
      guard !child.isHidden, !child.bounds.isEmpty else { return nil }
      return child
    }

    for child in root.subviews {
      if child.next is UIViewController { continue }
      if let element = findElement(in: child, id: id) {
        return element
      }
    }
    return nil
  }
}
