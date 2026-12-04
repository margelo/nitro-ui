internal import UIKit

final class LabelView: UILabel {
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
      setNeedsDisplay()
    }
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    let alignment = resolvedParagraphAlignment
    if textAlignment != alignment { textAlignment = alignment }
  }

  override func drawText(in rect: CGRect) {
    let contentRect = rect.inset(by: contentInsets)
    super.drawText(in: contentRect)
  }

  /// The distance from the top of a content box of this size to the baseline of the first line.
  func firstBaseline(in size: CGSize) -> CGFloat {
    guard let attributedText, attributedText.length > 0 else { return 0 }
    // UILabel centers its lines in the box.
    let bounds = CGRect(origin: .zero, size: size)
    let lines = textRect(forBounds: bounds, limitedToNumberOfLines: numberOfLines)
    let paragraph = attributedText.attribute(.paragraphStyle, at: 0, effectiveRange: nil) as? NSParagraphStyle
    let lineHeight = paragraph?.maximumLineHeight ?? 0
    // A fixed line height keeps the descender at the bottom of the line. Extra space goes above the glyphs.
    let ascent = lineHeight > 0 ? lineHeight + font.descender : font.ascender
    return lines.minY + ascent
  }
}
