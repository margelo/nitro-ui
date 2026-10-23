internal import UIKit

protocol ViewLifecycleDelegate: AnyObject {
  func willShow()
  func willHide()
}

final class CustomImageView: UIImageView {
  weak var delegate: (any ViewLifecycleDelegate)?

  init() {
    super.init(image: nil)
  }

  required init?(coder: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  override func willMove(toWindow newWindow: UIWindow?) {
    super.willMove(toWindow: newWindow)
    if newWindow != nil {
      delegate?.willShow()
    } else {
      delegate?.willHide()
    }
  }
}
