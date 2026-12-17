internal import NitroModules
internal import UIKit

final class HybridMaskedView: HybridMaskedViewSpec {
  typealias AllowedChildrenType = any View

  let view = UIView()
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
  var accessibilityAttributes = AccessibilityAttributes()
  private var children: [UIView] = []

  override init() throws {
    try super.init()
  }

  func appendChild(child: any HybridViewSpec) throws {
    let childView = child.view
    children.removeAll { $0 === childView }
    children.append(childView)
    child.parentReference = self
    updateMask()
  }

  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    if child === beforeChild { return }
    let childView = child.view
    let beforeView = beforeChild.view
    guard children.contains(where: { $0 === beforeView }) else {
      throw RuntimeError("Mask sibling is missing.")
    }
    children.removeAll { $0 === childView }
    guard let index = children.firstIndex(where: { $0 === beforeView }) else {
      throw RuntimeError("Mask sibling is missing.")
    }
    children.insert(childView, at: index)
    child.parentReference = self
    updateMask()
  }

  func removeChild(child: any HybridViewSpec) throws {
    let childView = child.view
    children.removeAll { $0 === childView }
    childView.removeFromSuperview()
    child.parentReference = nil
    updateMask()
  }

  private func updateMask() {
    view.mask = nil
    for (index, child) in children.enumerated() {
      if index == 0 {
        child.removeFromSuperview()
        view.mask = child
      } else {
        view.addSubview(child)
      }
    }
  }
}
