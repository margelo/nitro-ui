internal import NitroModules
internal import UIKit
internal import NitroLayout

final class HybridLabel: HybridLabelSpec {
  typealias AllowedChildrenType = Never

  let view: LabelView
  let layoutNode: LayoutNode
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  override init() throws {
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
      let measuredSize = label.sizeThatFits(availableSize)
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

  var text: String? {
    get { view.text }
    set {
      guard view.text != newValue else { return }
      view.text = newValue
      needsTextUpdate = true
      NLMarkDirty(layoutNode.ref)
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

    // Android sizes text in sp, so it follows the user's font scale. Dynamic Type is the same
    // setting on iOS.
    let metrics = UIFontMetrics.default
    let scaledFontSize = metrics.scaledValue(for: fontSize)
    let resolvedFont: UIFont
    if let font {
      resolvedFont = try AssetFonts.load(name: font, size: scaledFontSize)
    } else {
      let weight = fontWeight.toUIFontWeight()
      resolvedFont = UIFont.systemFont(ofSize: scaledFontSize, weight: weight)
    }
    let textColor = UIColor(rgba: rgba)
    let paragraph = NSMutableParagraphStyle()
    paragraph.alignment = view.resolvedParagraphAlignment
    paragraph.lineBreakMode = ellipsizeMode == .tail ? .byTruncatingTail : .byClipping
    if let lineHeight {
      let scaledLineHeight = metrics.scaledValue(for: lineHeight)
      paragraph.minimumLineHeight = scaledLineHeight
      paragraph.maximumLineHeight = scaledLineHeight
    }
    let attributes: [NSAttributedString.Key: Any] = [
      .font: resolvedFont,
      .foregroundColor: textColor,
      .paragraphStyle: paragraph,
    ]
    let content = text ?? ""
    let attributedText = NSAttributedString(string: content, attributes: attributes)
    view.font = resolvedFont
    view.textColor = textColor
    view.numberOfLines = lines
    view.lineBreakMode = paragraph.lineBreakMode
    view.attributedText = attributedText
    NLMarkDirty(layoutNode.ref)
    needsTextUpdate = false
  }
}
