internal import NitroModules
internal import NitroUIErrorReporting
internal import UIKit
internal import NitroLayout

final class HybridLabel: HybridLabelSpec {
  typealias AllowedChildrenType = Never

  let view: LabelView
  let layoutNode: LayoutNode
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  /// How the label measures and draws its text. It is fixed when the label is created.
  let iosRenderer: IOSTextRenderer

  init(iosRenderer: IOSTextRenderer?) throws {
    self.iosRenderer = iosRenderer ?? .label
    let label = LabelView()
    view = label

    layoutNode = LayoutNode(measure: { width, widthMode, height, heightMode in
      let availableWidth = widthMode == NLMeasureUndefined
        ? CGFloat.greatestFiniteMagnitude
        : CGFloat(width)
      let availableHeight = heightMode == NLMeasureUndefined
        ? CGFloat.greatestFiniteMagnitude
        : CGFloat(height)
      let availableSize = CGSize(width: availableWidth, height: availableHeight)
      let measuredSize = label.textSize(fitting: availableSize)
      var measuredWidth = Float(measuredSize.width)
      var measuredHeight = Float(measuredSize.height)

      if widthMode == NLMeasureExactly {
        measuredWidth = width
      } else if widthMode == NLMeasureAtMost {
        measuredWidth = min(measuredWidth, width)
      }

      if heightMode == NLMeasureExactly {
        measuredHeight = height
      } else if heightMode == NLMeasureAtMost {
        measuredHeight = min(measuredHeight, height)
      }

      return NLSize(width: measuredWidth, height: measuredHeight)
    })
    // The accessibility audit checks this flag. The label applies a new setting itself in
    // contentSizeCategoryDidChange(), which also requests layout, so the text gets a frame for its new size.
    label.adjustsFontForContentSizeCategory = true
    try super.init()
    label.onContentSizeCategoryChange = { [weak self] in
      self?.contentSizeCategoryDidChange()
    }
  }

  /// The Dynamic Type setting of the text on screen, or nil before it was first applied.
  private var appliedContentSizeCategory: UIContentSizeCategory?

  /// The setting to size the text for: the label's own once it is in a window, the app's before that.
  private var contentSizeCategory: UIContentSizeCategory {
    view.window != nil ? view.traitCollection.preferredContentSizeCategory
      : UIApplication.shared.preferredContentSizeCategory
  }

  private func contentSizeCategoryDidChange() {
    // The first afterUpdate() applies the setting, even when the label joins a window before it. Moving into a window
    // also reports a trait change, which needs no work when the setting is the same.
    guard let appliedContentSizeCategory, contentSizeCategory != appliedContentSizeCategory else { return }
    rebuildText()
  }

  func setFrame(frame: Frame) throws {
    // setFrame gets called when we are done calculating the layout
    // For the text content we have to consider any insets, which we are applying here
    view.contentInsets = layoutNode.contentInsets
    view.bounds.size = CGSize(width: frame.width, height: frame.height)
    view.center = CGPoint(x: frame.x + frame.width / 2,
                          y: frame.y + frame.height / 2)
  }

  private var needsTextUpdate = true
  private var content: String?
  /// The style of the line the `core-text` renderer shows, kept so a text change can reuse it.
  private var lineStyle: TextLine.Style?
  /// The size the layout last measured for the line. Layout only needs to run again when it changes.
  private var lineSize: CGSize?

  var text: String? {
    get { content }
    set {
      guard content != newValue else { return }
      content = newValue
      switch iosRenderer {
      case .label:
        view.text = newValue
        needsTextUpdate = true
        layoutNode.markDirty()
      case .coreText:
        guard let lineStyle else {
          // The first afterUpdate() creates the style and shows the line.
          needsTextUpdate = true
          return
        }
        // Applies at once like the label renderer, so setting only the text needs no afterUpdate().
        showLine(style: lineStyle)
      }
    }
  }
  var color: Double = 0x000000ff { didSet { needsTextUpdate = true } }
  var fontSize: Double = 17 { didSet { needsTextUpdate = true } }
  var fontWeight: FontWeight = .regular { didSet { needsTextUpdate = true } }
  var font: String? { didSet { needsTextUpdate = true } }
  var lineHeight: Double? { didSet { needsTextUpdate = true } }
  var textAlign: TextAlignment? {
    get { view.paragraphAlignment }
    set {
      view.paragraphAlignment = newValue
      needsTextUpdate = true
    }
  }
  var numberOfLines: Double = 0 { didSet { needsTextUpdate = true } }
  var ellipsizeMode: EllipsizeMode = .tail { didSet { needsTextUpdate = true } }
  var lineCount: Double { Double(view.countLines()) }

  func afterUpdate() throws {
    guard needsTextUpdate else { return }
    guard fontSize.isFinite && fontSize > 0 else {
      throw RuntimeError("fontSize must be a positive, finite number.")
    }
    guard let lines = Int(exactly: numberOfLines), lines >= 0 else {
      throw RuntimeError("numberOfLines must be a nonnegative integer.")
    }
    let textColor = try UIColor(rgba: color)
    if let lineHeight {
      guard lineHeight.isFinite && lineHeight > 0 else {
        throw RuntimeError("lineHeight must be a positive, finite number.")
      }
    }
    if iosRenderer == .coreText {
      guard lines == 1 else {
        throw RuntimeError("iosRenderer \"core-text\" draws a single line. Set numberOfLines to 1 or use the \"label\" renderer.")
      }
    }

    // Android sizes text in sp, so it follows the user's font scale. Dynamic Type is the same setting on iOS.
    let metrics = UIFontMetrics.default
    let baseFont: UIFont
    if let font, let loaded = try AssetFonts.load(name: font, size: fontSize, label: self) {
      baseFont = loaded
    } else {
      let weight = fontWeight.toUIFontWeight()
      baseFont = UIFont.systemFont(ofSize: fontSize, weight: weight)
    }
    let category = contentSizeCategory
    let traits = UITraitCollection(preferredContentSizeCategory: category)
    let resolvedFont = metrics.scaledFont(for: baseFont, compatibleWith: traits)
    let scaledLineHeight = lineHeight.map { metrics.scaledValue(for: $0, compatibleWith: traits) }

    switch iosRenderer {
    case .label:
      let paragraph = NSMutableParagraphStyle()
      paragraph.alignment = view.resolvedParagraphAlignment
      paragraph.lineBreakMode = ellipsizeMode == .tail ? .byTruncatingTail : .byClipping
      if let scaledLineHeight {
        paragraph.minimumLineHeight = scaledLineHeight
        paragraph.maximumLineHeight = scaledLineHeight
      }
      let attributes: [NSAttributedString.Key: Any] = [
        .font: resolvedFont,
        .foregroundColor: textColor,
        .paragraphStyle: paragraph,
      ]
      let attributedText = NSAttributedString(string: content ?? "", attributes: attributes)
      view.font = resolvedFont
      view.textColor = textColor
      view.numberOfLines = lines
      view.lineBreakMode = paragraph.lineBreakMode
      view.attributedText = attributedText
      layoutNode.markDirty()
    case .coreText:
      let style = TextLine.Style(font: resolvedFont,
                                 color: textColor.cgColor,
                                 alignment: view.paragraphAlignment,
                                 truncatesTail: ellipsizeMode == .tail,
                                 lineHeight: scaledLineHeight)
      lineStyle = style
      view.textColor = textColor
      showLine(style: style)
    }
    appliedContentSizeCategory = category
    needsTextUpdate = false
  }

  /// Shows the downloaded font and lays the text out again, or reports why the font never arrived.
  func fontSettled() {
    rebuildText()
  }

  private func rebuildText() {
    needsTextUpdate = true
    do {
      try afterUpdate()
    } catch {
      UncaughtErrorReporter.reportAssetFailure(error)
    }
    invalidateLayout()
  }

  /// Shows `content` as the `core-text` line and requests layout when the line's size changed.
  private func showLine(style: TextLine.Style) {
    let line = TextLine(text: content, style: style, reusing: view.line)
    view.line = line
    let size = line?.size(displayScale: view.displayScale) ?? .zero
    guard size != lineSize else { return }
    lineSize = size
    layoutNode.markDirty()
  }
}
