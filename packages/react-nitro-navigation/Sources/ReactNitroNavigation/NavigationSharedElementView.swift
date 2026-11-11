internal import UIKit

final class NavigationSharedElementView: UIView {
  var sharedElementId: String?

  static func findElement(in root: UIView, id: String) -> UIView? {
    if root.isHidden { return nil }
    if let marker = root as? NavigationSharedElementView, marker.sharedElementId == id {
      let children = marker.subviews
      guard children.count == 1, let child = children.first else { return nil }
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
