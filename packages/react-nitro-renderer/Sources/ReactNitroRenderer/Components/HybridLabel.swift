internal import NitroModules
internal import UIKit
internal import yoga

final class HybridLabel: HybridLabelSpec {
  typealias AllowedChildrenType = Never

  let view: LabelView
  let yogaNode: YGNode
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  override init() throws {
    let label = LabelView()
    view = label
    
    yogaNode = YGNode(measure: { width, widthMode, height, heightMode in
      let availableWidth = widthMode == .undefined
        ? CGFloat.greatestFiniteMagnitude
        : CGFloat(width)
      let availableHeight = heightMode == .undefined
        ? CGFloat.greatestFiniteMagnitude
        : CGFloat(height)
      let availableSize = CGSize(width: availableWidth, height: availableHeight)
      let measuredSize = label.sizeThatFits(availableSize)
      var measuredWidth = Float(measuredSize.width)
      var measuredHeight = Float(measuredSize.height)

      if widthMode == .exactly {
        measuredWidth = width
      } else if widthMode == .atMost {
        measuredWidth = min(measuredWidth, width)
      }

      if heightMode == .exactly {
        measuredHeight = height
      } else if heightMode == .atMost {
        measuredHeight = min(measuredHeight, height)
      }

      return YGSize(width: measuredWidth, height: measuredHeight)
    })
    try super.init()
  }

  func setFrame(frame: Frame) throws {
    // setFrame gets called when we are done calculating the layout
    // For the text content we have to consider any insets, which we are applying here
    let top = contentInset(for: .top)
    let left = contentInset(for: .left)
    let bottom = contentInset(for: .bottom)
    let right = contentInset(for: .right)
    view.contentInsets = UIEdgeInsets(top: top, left: left, bottom: bottom, right: right)
    view.bounds.size = CGSize(width: frame.width, height: frame.height)
    view.center = CGPoint(x: frame.x + frame.width / 2,
                          y: frame.y + frame.height / 2)
  }

  private func contentInset(for edge: YGEdge) -> CGFloat {
    let border = YGNodeLayoutGetBorder(yogaNode.ref, edge)
    let padding = YGNodeLayoutGetPadding(yogaNode.ref, edge)
    let inset = border + padding
    return CGFloat(inset)
  }
  
  private var needsTextUpdate = true

  var selectable = false { didSet { needsTextUpdate = true } }
  var isUserInteractionEnabled: Bool {
    get { view.isUserInteractionEnabled }
    set { view.gestureInteractionEnabled = newValue }
  }

  var text: String? { didSet { needsTextUpdate = true } }
  var spans: [LabelSpan]? { didSet { needsTextUpdate = true } }

  func setOnLinkPress(handler: (any Callback<Double, Void>)?) {
    view.linkHandler = handler
  }

  var color: Double = 0x000000ff { didSet { needsTextUpdate = true } }
  var fontSize: Double = 17 { didSet { needsTextUpdate = true } }
  var fontWeight: FontWeight = .regular { didSet { needsTextUpdate = true } }
  var font: String? { didSet { needsTextUpdate = true } }
  var lineHeight: Double? { didSet { needsTextUpdate = true } }
  var numberOfLines: Double = 0 { didSet { needsTextUpdate = true } }
  var ellipsizeMode: EllipsizeMode = .tail { didSet { needsTextUpdate = true } }

  func afterUpdate() throws {
    defaultAfterUpdate()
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

    let resolvedFont: UIFont
    if let font {
      resolvedFont = try AssetFonts.load(name: font, size: fontSize)
    } else {
      let weight = fontWeight.toUIFontWeight()
      resolvedFont = UIFont.systemFont(ofSize: fontSize, weight: weight)
    }
    let textColor = UIColor(rgba: rgba)
    let paragraph = NSMutableParagraphStyle()
    let truncation: NSLineBreakMode = ellipsizeMode == .tail ? .byTruncatingTail : .byClipping
    paragraph.lineBreakMode = selectable || spans != nil ? .byWordWrapping : truncation
    if let lineHeight {
      paragraph.minimumLineHeight = lineHeight
      paragraph.maximumLineHeight = lineHeight
    }
    let attributes: [NSAttributedString.Key: Any] = [
      .font: resolvedFont,
      .foregroundColor: textColor,
      .paragraphStyle: paragraph,
    ]
    view.allowsRangeSelection = selectable
    view.font = resolvedFont
    view.textColor = textColor
    view.numberOfLines = lines
    view.lineBreakMode = truncation
    if let spans {
      let result = NSMutableAttributedString(string: "")
      for (index, span) in spans.enumerated() {
        var spanAttributes = attributes
        if let color = span.color {
          guard let rgba = UInt32(exactly: color) else {
            throw RuntimeError("Text span color must be an integer in 0xRRGGBBAA format.")
          }
          spanAttributes[.foregroundColor] = UIColor(rgba: rgba)
        }
        if let href = span.href {
          guard let url = URL(string: href), url.scheme != nil else {
            throw RuntimeError("Text span href must be an absolute URL.")
          }
          spanAttributes[.link] = url
          spanAttributes[.nitroLinkSpanIndex] = index
        }
        if span.underline == true {
          spanAttributes[.underlineStyle] = NSUnderlineStyle.single.rawValue
        }
        let part = NSAttributedString(string: span.text, attributes: spanAttributes)
        result.append(part)
      }
      view.showAttributedParagraph(result)
    } else {
      let content = text ?? ""
      let string = NSAttributedString(string: content, attributes: attributes)
      if selectable {
        view.showAttributedParagraph(string)
      } else {
        view.showPlainText(string)
      }
    }
    YGNodeMarkDirty(yogaNode.ref)
    needsTextUpdate = false
  }
}
