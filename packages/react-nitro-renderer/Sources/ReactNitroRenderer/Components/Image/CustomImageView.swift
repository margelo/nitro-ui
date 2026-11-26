internal import UIKit

final class CustomImageView: UIImageView {
  weak var delegate: (any ViewLifecycleDelegate)?
  private var attachedSize: CGSize = .zero
  private var attachedTraits: UITraitCollection?

  init() {
    super.init(image: nil)
  }

  required init?(coder: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    do {
      if window != nil {
        attachedSize = bounds.size
        attachedTraits = traitCollection
        try delegate?.willShow()
      } else {
        attachedTraits = nil
        try delegate?.willHide()
      }
    } catch {
      UIErrorHandler.report(error)
    }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    guard window != nil, bounds.size != attachedSize else { return }
    attachedSize = bounds.size
    do {
      try delegate?.layoutSizeDidChange()
    } catch {
      UIErrorHandler.report(error)
    }
  }

  override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
    super.traitCollectionDidChange(previousTraitCollection)
    guard window != nil, let attachedTraits, attachedTraits != traitCollection else { return }
    self.attachedTraits = traitCollection
    do {
      try delegate?.displayTraitsDidChange()
    } catch {
      UIErrorHandler.report(error)
    }
  }
}
