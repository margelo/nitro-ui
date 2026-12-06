internal import NitroModules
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
    try super.init()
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
        NLMarkDirty(layoutNode.ref)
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
    guard let rgba = UInt32(exactly: color) else {
      throw RuntimeError("Text color must be an integer in 0xRRGGBBAA format.")
    }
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

    let resolvedFont: UIFont
    if let font {
      resolvedFont = try AssetFonts.load(name: font, size: fontSize)
    } else {
      let weight = fontWeight.toUIFontWeight()
      resolvedFont = UIFont.systemFont(ofSize: fontSize, weight: weight)
    }
    let textColor = UIColor(rgba: rgba)

    switch iosRenderer {
    case .label:
      let paragraph = NSMutableParagraphStyle()
      paragraph.alignment = view.resolvedParagraphAlignment
      paragraph.lineBreakMode = ellipsizeMode == .tail ? .byTruncatingTail : .byClipping
      if let lineHeight {
        paragraph.minimumLineHeight = lineHeight
        paragraph.maximumLineHeight = lineHeight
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
      NLMarkDirty(layoutNode.ref)
    case .coreText:
      let style = TextLine.Style(font: resolvedFont,
                                 color: textColor.cgColor,
                                 alignment: view.paragraphAlignment,
                                 truncatesTail: ellipsizeMode == .tail,
                                 lineHeight: lineHeight.map { CGFloat($0) })
      lineStyle = style
      showLine(style: style)
    }
    needsTextUpdate = false
  }

  /// Shows `content` as the `core-text` line and requests layout when the line's size changed.
  private func showLine(style: TextLine.Style) {
    let scale = view.displayScale
    if !view.hasLine, lineSize == nil, let content, !content.isEmpty {
      // Nothing has measured a new label yet, so its first line can be shaped and drawn in the background.
      let isRightToLeft = view.effectiveUserInterfaceLayoutDirection == .rightToLeft
      let preparation = TextLinePreparation(text: content, style: style, isRightToLeft: isRightToLeft, displayScale: scale)
      view.showLine(preparedBy: preparation)
      NLMarkDirty(layoutNode.ref)
      return
    }
    let previous = view.line
    // A prepared first line was measured by layout without passing through here.
    let previousSize = lineSize ?? previous?.size(displayScale: scale)
    let line = TextLine(text: content, style: style, reusing: previous)
    view.line = line
    let size = line?.size(displayScale: scale) ?? .zero
    lineSize = size
    guard size != previousSize else { return }
    NLMarkDirty(layoutNode.ref)
  }
}
