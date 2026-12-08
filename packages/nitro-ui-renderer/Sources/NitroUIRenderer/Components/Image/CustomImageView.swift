internal import UIKit

final class CustomImageView: UIImageView, ShadowContentHost {
  private var shadowChain: ImageShadowChain?
  var styledContent: UIView { shadowChain?.imageView ?? self }

  // The image as loaded. A tint shows it as a template image instead.
  private var source: UIImage?
  var tint: UIColor? {
    didSet { showImage() }
  }

  // UIKit reads this getter to draw, so it returns the image as shown.
  override var image: UIImage? {
    get {
      if let shadowChain { return shadowChain.imageView.image }
      return super.image
    }
    set {
      guard source !== newValue else { return }
      source = newValue
      showImage()
    }
  }

  private func showImage() {
    let shown = tint == nil ? source : source?.withRenderingMode(.alwaysTemplate)
    if let shadowChain {
      shadowChain.imageView.image = shown
      shadowChain.imageView.tintColor = tint
    } else {
      super.image = shown
      super.tintColor = tint
    }
  }

  override var backgroundColor: UIColor? {
    get {
      if let shadowChain { return shadowChain.imageView.backgroundColor }
      return super.backgroundColor
    }
    set {
      if let shadowChain { shadowChain.imageView.backgroundColor = newValue }
      else { super.backgroundColor = newValue }
    }
  }

  override var contentMode: UIView.ContentMode {
    didSet { shadowChain?.imageView.contentMode = contentMode }
  }

  func setDropShadows(_ shadows: [DropShadowOptions]) throws {
    if let shadowChain, shadowChain.options == shadows { return }
    if shadowChain == nil && shadows.isEmpty { return }
    let next: ImageShadowChain?
    if shadows.isEmpty { next = nil }
    else { next = try ImageShadowChain(shadows, bounds: bounds) }
    let fill = backgroundColor
    let oldContent = styledContent
    let newContent: UIView = next?.imageView ?? self
    transferShadowContentStyle(from: oldContent, to: newContent)
    shadowChain?.root.removeFromSuperview()
    shadowChain = next
    if let next {
      super.image = nil
      super.backgroundColor = nil
      next.imageView.contentMode = contentMode
      addSubview(next.root)
      updateShadowRasterizationScale()
    }
    showImage()
    backgroundColor = fill
  }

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
    updateShadowRasterizationScale()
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
    if traitCollection.displayScale != previousTraitCollection?.displayScale { updateShadowRasterizationScale() }
    guard window != nil, let attachedTraits, attachedTraits != traitCollection else { return }
    self.attachedTraits = traitCollection
    do {
      try delegate?.displayTraitsDidChange()
    } catch {
      UIErrorHandler.report(error)
    }
  }

  private func updateShadowRasterizationScale() {
    let scale = traitCollection.displayScale
    guard let shadowChain, scale > 0 else { return }
    shadowChain.root.layer.rasterizationScale = scale
  }
}
