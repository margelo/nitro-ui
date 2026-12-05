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

  // UILabel paints its backgroundColor into the drawn text, which the layer's corner radius doesn't clip.
  // Fill the layer instead, so a rounded Text doesn't need overflow: 'hidden'.
  override var backgroundColor: UIColor? {
    get { layer.backgroundColor.map(UIColor.init(cgColor:)) }
    set {
      // A clear UILabel background keeps the drawn text transparent around the glyphs.
      super.backgroundColor = .clear
      layer.backgroundColor = newValue?.cgColor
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
}
