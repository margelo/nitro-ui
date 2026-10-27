internal import NitroModules
internal import ReactNitroRenderer
internal import UIKit
internal import yoga

final class HybridNavigationScreen: HybridNavigationScreenSpec {
  typealias AllowedChildrenType = any View

  let yogaNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  let viewController: any HybridViewControllerSpec
  var view: UIView { return viewController.viewController.view }

  override init() throws {
    viewController = try createViewController()
    try super.init()
    YGNodeStyleSetPositionType(yogaNode.ref, .absolute)
    YGNodeStyleSetPosition(yogaNode.ref, .all, 0)
    view.backgroundColor = .systemBackground
  }

  var title: String? {
    get { return viewController.viewController.title }
    set { viewController.viewController.title = newValue }
  }

  func setFrame(frame: Frame) throws {
    // UIKit positions the screen root during transitions; Yoga only positions its children.
  }
}
