internal import UIKit

final class NavigationSharedElementView: UIView {
  var sharedElementId: String?

  static func findZoomSource(in root: UIView, id: String) -> UIView? {
    guard let child = findElement(in: root, id: id) else { return nil }
    guard let marker = child.superview as? NavigationSharedElementView,
          (child.layer.backgroundColor?.alpha ?? 0) > 0,
          (marker.layer.backgroundColor?.alpha ?? 0) == 0,
          CATransform3DIsIdentity(child.layer.transform),
          child.frame == marker.bounds else { return child }

    // UIKit uses the source background to fill the area outside the aligned element.
    // The transparent marker includes the child in the snapshot without adding a fill color.
    return marker
  }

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
