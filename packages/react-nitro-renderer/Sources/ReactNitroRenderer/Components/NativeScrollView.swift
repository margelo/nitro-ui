internal import UIKit

final class NativeScrollView: UIScrollView, UIScrollViewDelegate {
  var followBottom = false {
    didSet {
      guard followBottom != oldValue else { return }
      followsBottom = followBottom
      requestedBottom = nil
      setNeedsLayout()
    }
  }

  private var followsBottom = true
  private var requestedBottom: CGFloat?

  init() {
    super.init(frame: .zero)
    delegate = self
  }

  required init?(coder: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  func updateContentSize(_ size: CGSize) {
    guard contentSize != size else { return }
    contentSize = size
    setNeedsLayout()
  }

  override func adjustedContentInsetDidChange() {
    super.adjustedContentInsetDidChange()
    setNeedsLayout()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    guard followBottom, bounds.height > 0 else { return }
    let bottom = bottomOffset
    if bottom == -adjustedContentInset.top {
      followsBottom = true
    }
    guard followsBottom, isTracking == false,
          isDragging == false, isDecelerating == false else { return }
    guard requestedBottom != bottom else { return }
    requestedBottom = bottom
    guard abs(contentOffset.y - bottom) > 0.5 else { return }
    let offset = CGPoint(x: contentOffset.x, y: bottom)
    let animated = window != nil && UIAccessibility.isReduceMotionEnabled == false
    setContentOffset(offset, animated: animated)
  }

  func scrollViewWillBeginDragging(_ scrollView: UIScrollView) {
    followsBottom = false
    requestedBottom = nil
  }

  func scrollViewDidEndDragging(_ scrollView: UIScrollView, willDecelerate decelerate: Bool) {
    if decelerate == false {
      resumeFollowingIfNearBottom()
    }
  }

  func scrollViewDidEndDecelerating(_ scrollView: UIScrollView) {
    resumeFollowingIfNearBottom()
  }

  func scrollViewShouldScrollToTop(_ scrollView: UIScrollView) -> Bool {
    followsBottom = false
    requestedBottom = nil
    return true
  }

  private var bottomOffset: CGFloat {
    let inset = adjustedContentInset
    let contentBottom = contentSize.height - bounds.height + inset.bottom
    return max(-inset.top, contentBottom)
  }

  private func resumeFollowingIfNearBottom() {
    let distanceToBottom = bottomOffset - contentOffset.y
    followsBottom = distanceToBottom <= 44
    setNeedsLayout()
  }
}
