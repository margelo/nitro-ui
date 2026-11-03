internal import NitroModules
internal import ReactNitroRenderer
internal import UIKit

final class HybridNavigationScreen: HybridNavigationScreenSpec {
  typealias AllowedChildrenType = any View

  let yogaNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
  let viewController: any HybridViewControllerSpec
  var view: UIView { return viewController.viewController.view }

  override init() throws {
    viewController = try HybridViewController()
    try super.init()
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
