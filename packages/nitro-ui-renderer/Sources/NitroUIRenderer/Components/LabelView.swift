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

  /// The number of lines the text takes at the current width, up to `numberOfLines`.
  /// UILabel keeps no line count, so this lays the text out again with TextKit.
  func countLines() -> Int {
    guard let attributedText, attributedText.length > 0 else { return 0 }
    let width = bounds.inset(by: contentInsets).width
    guard width > 0 else { return 0 }

    let storage = NSTextStorage(attributedString: attributedText)
    // UILabel wraps every line and applies its line break mode to the last one only.
    // TextKit would apply a truncating paragraph mode to every line instead.
    storage.enumerateAttribute(.paragraphStyle, in: NSRange(location: 0, length: storage.length)) {
      value, range, _ in
      guard let style = value as? NSParagraphStyle, style.lineBreakMode != .byWordWrapping else {
        return
      }
      let wrapping = NSMutableParagraphStyle()
      wrapping.setParagraphStyle(style)
      wrapping.lineBreakMode = .byWordWrapping
      storage.addAttribute(.paragraphStyle, value: wrapping, range: range)
    }
    let container = NSTextContainer(size: CGSize(width: width, height: .greatestFiniteMagnitude))
    container.lineFragmentPadding = 0
    container.maximumNumberOfLines = numberOfLines
    container.lineBreakMode = lineBreakMode
    let layoutManager = NSLayoutManager()
    layoutManager.addTextContainer(container)
    storage.addLayoutManager(layoutManager)

    let glyphs = layoutManager.glyphRange(for: container)
    var count = 0
    layoutManager.enumerateLineFragments(forGlyphRange: glyphs) { _, _, _, _, _ in
      count += 1
    }
    return count
  }
}
