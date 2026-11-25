internal import UIKit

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
    do {
      if newWindow != nil {
        try delegate?.willShow()
      } else {
        try delegate?.willHide()
      }
    } catch {
      UIErrorHandler.report(error)
    }
  }
}
