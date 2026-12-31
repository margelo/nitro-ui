internal import UIKit

private let animatedViewports: CGFloat = 2

func scrollToTop(in screen: UIView) {
  guard let scrollView = findScrolledScrollView(in: screen) else { return }
  if scrollView.delegate?.scrollViewShouldScrollToTop?(scrollView) == false { return }
  let x = scrollView.contentOffset.x
  let top = -scrollView.adjustedContentInset.top
  let jumpOffset = top + scrollView.bounds.height * animatedViewports
  if scrollView.contentOffset.y > jumpOffset {
    scrollView.setContentOffset(CGPoint(x: x, y: jumpOffset), animated: false)
  }
  scrollView.setContentOffset(CGPoint(x: x, y: top), animated: true)
}

func containsPoppableStack(_ controller: UIViewController) -> Bool {
  if let stack = controller as? UINavigationController, stack.viewControllers.count > 1,
     stack.viewIfLoaded?.window != nil {
    return true
  }
  return controller.children.contains(where: containsPoppableStack)
}

private func findScrolledScrollView(in root: UIView) -> UIScrollView? {
  var queue = [root]
  var index = 0
  while index < queue.count {
    let view = queue[index]
    index += 1
    if view.isHidden || view.alpha == 0 { continue }
    if let scrollView = view as? UIScrollView, !(scrollView is UITextView), scrollView.scrollsToTop,
       scrollView.contentOffset.y > -scrollView.adjustedContentInset.top {
      return scrollView
    }
    queue.append(contentsOf: view.subviews.reversed())
  }
  return nil
}
