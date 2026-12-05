internal import UIKit

final class LabelView: UILabel, AccessibilityActionPerforming {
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

  // MARK: Accessibility actions

  var performAccessibilityAction: ((String) -> Bool)?

  override func accessibilityActivate() -> Bool {
    if performAccessibilityAction?("activate") == true { return true }
    return super.accessibilityActivate()
  }

  override func accessibilityIncrement() {
    if performAccessibilityAction?("increment") == true { return }
    super.accessibilityIncrement()
  }

  override func accessibilityDecrement() {
    if performAccessibilityAction?("decrement") == true { return }
    super.accessibilityDecrement()
  }

  override func accessibilityPerformEscape() -> Bool {
    if performAccessibilityAction?("escape") == true { return true }
    return super.accessibilityPerformEscape()
  }

  override func accessibilityPerformMagicTap() -> Bool {
    if performAccessibilityAction?("magicTap") == true { return true }
    return super.accessibilityPerformMagicTap()
  }
}
