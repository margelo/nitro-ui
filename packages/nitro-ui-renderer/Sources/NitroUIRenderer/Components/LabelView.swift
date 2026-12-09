internal import UIKit

final class LabelView: UILabel {
  /// Called after the Dynamic Type setting changed, once the label has the new traits.
  var onContentSizeCategoryChange: (() -> Void)?

  init() {
    super.init(frame: .zero)
    if #available(iOS 17.0, *) {
      registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (label: LabelView, _: UITraitCollection) in
        label.onContentSizeCategoryChange?()
      }
    }
  }

  required init?(coder: NSCoder) {
    fatalError("LabelView is created in code.")
  }

  // registerForTraitChanges needs iOS 17, so iOS 16 reports changes here.
  override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
    super.traitCollectionDidChange(previousTraitCollection)
    // iOS 27 still calls this deprecated method, and registerForTraitChanges already reports the change.
    if #available(iOS 17.0, *) { return }
    guard traitCollection.preferredContentSizeCategory != previousTraitCollection?.preferredContentSizeCategory else {
      return
    }
    onContentSizeCategoryChange?()
  }

  var paragraphAlignment: TextAlignment?
  var resolvedParagraphAlignment: NSTextAlignment {
    switch paragraphAlignment {
    case .center: return .center
    case .start: return effectiveUserInterfaceLayoutDirection == .rightToLeft ? .right : .left
    case .end: return effectiveUserInterfaceLayoutDirection == .rightToLeft ? .left : .right
    case .justify: return .justified
    case nil: return .natural
    }
  }

  var contentInsets: UIEdgeInsets = .zero {
    didSet {
      guard contentInsets != oldValue else { return }
      if let lineLayer { fit(lineLayer) }
      setNeedsDisplay()
    }
  }

  /// The line the `core-text` renderer draws. The label itself has no text while it is set.
  var line: TextLine? {
    didSet {
      guard let line else {
        lineLayer?.removeFromSuperlayer()
        lineLayer = nil
        return
      }
      let target = lineLayer ?? addLineLayer()
      target.line = line
      fit(target)
    }
  }

  private var lineLayer: TextLineLayer?

  var displayScale: CGFloat {
    let scale = traitCollection.displayScale
    return scale > 0 ? scale : UIScreen.main.scale
  }

  /// The size the text needs with the active renderer.
  func textSize(fitting availableSize: CGSize) -> CGSize {
    if let line {
      return line.size(displayScale: displayScale)
    }
    return sizeThatFits(availableSize)
  }

  // The label reads its own text to VoiceOver. A drawn line needs to supply it.
  override var accessibilityLabel: String? {
    get { line?.text ?? super.accessibilityLabel }
    set { super.accessibilityLabel = newValue }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    let alignment = resolvedParagraphAlignment
    if textAlignment != alignment { textAlignment = alignment }
    if let lineLayer { fit(lineLayer) }
  }

  override func drawText(in rect: CGRect) {
    let contentRect = rect.inset(by: contentInsets)
    super.drawText(in: contentRect)
  }

  /// The number of lines UILabel laid the text out in, up to `numberOfLines`.
  /// It reads a private UILabel property, so only Debug builds have it. Release builds return 0.
  /// UILabel measures its full bounds, so the count does not account for `contentInsets`.
  func countLines() -> Int {
    #if DEBUG
      // The `core-text` renderer draws one line and leaves the label without text.
      if line != nil { return 1 }
      guard let attributedText, attributedText.length > 0 else { return 0 }
      let key = "_measuredNumberOfLines"
      guard responds(to: NSSelectorFromString(key)) else { return 0 }
      return (value(forKey: key) as? Int) ?? 0
    #else
      return 0
    #endif
  }

  private func addLineLayer() -> TextLineLayer {
    let added = TextLineLayer()
    added.needsDisplayOnBoundsChange = true
    layer.addSublayer(added)
    lineLayer = added
    return added
  }

  /// Sizes the line layer to cover the label and the part of its line that reaches past the label.
  private func fit(_ lineLayer: TextLineLayer) {
    let scale = displayScale
    let textRect = bounds.inset(by: contentInsets)
    let overhang = lineLayer.line?.overhang(beyond: bounds, drawnIn: textRect, displayScale: scale) ?? .zero
    let covered = CGRect(x: bounds.minX,
                         y: bounds.minY - overhang.top,
                         width: bounds.width,
                         height: bounds.height + overhang.top + overhang.bottom)
    lineLayer.contentsScale = scale
    lineLayer.isRightToLeft = effectiveUserInterfaceLayoutDirection == .rightToLeft
    lineLayer.textRect = textRect
    if lineLayer.bounds != covered {
      // The layer keeps the label's coordinates, so its bounds start above the label when the line reaches there.
      lineLayer.bounds = covered
      lineLayer.position = CGPoint(x: covered.midX, y: covered.midY)
    }
  }
}
