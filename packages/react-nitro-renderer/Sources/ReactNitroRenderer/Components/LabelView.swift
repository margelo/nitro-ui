internal import NitroModules
internal import UIKit

extension NSAttributedString.Key {
  static let nitroLinkSpanIndex = Self("ReactNitroRenderer.linkSpanIndex")
}

final class LabelView: UILabel, UITextViewDelegate {
  private var richContent: UITextView?
  var linkHandler: (any Callback<Double, Void>)?
  var contentInsets: UIEdgeInsets = .zero {
    didSet {
      guard contentInsets != oldValue else { return }
      setNeedsLayout()
      setNeedsDisplay()
    }
  }

  func showAttributedParagraph(_ text: NSAttributedString) {
    let paragraph: UITextView
    if let richContent {
      paragraph = richContent
    } else {
      paragraph = UITextView()
      paragraph.backgroundColor = .clear
      paragraph.isEditable = false
      paragraph.isScrollEnabled = false
      paragraph.textContainerInset = .zero
      paragraph.textContainer.lineFragmentPadding = 0
      paragraph.adjustsFontForContentSizeCategory = false
      paragraph.linkTextAttributes = [:]
      paragraph.delegate = self
      richContent = paragraph
      addSubview(paragraph)
      isAccessibilityElement = false
      isUserInteractionEnabled = true
    }
    paragraph.textContainer.maximumNumberOfLines = numberOfLines
    if numberOfLines > 0 {
      paragraph.textContainer.lineBreakMode = lineBreakMode
    } else {
      paragraph.textContainer.lineBreakMode = .byWordWrapping
    }
    paragraph.attributedText = text
    setNeedsLayout()
  }

  func showPlainText(_ text: NSAttributedString) {
    if let richContent {
      richContent.removeFromSuperview()
      self.richContent = nil
      isAccessibilityElement = true
    }
    attributedText = text
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    richContent?.frame = bounds.inset(by: contentInsets)
  }

  override func drawText(in rect: CGRect) {
    guard richContent == nil else { return }
    let contentRect = rect.inset(by: contentInsets)
    super.drawText(in: contentRect)
  }

  override func sizeThatFits(_ size: CGSize) -> CGSize {
    if let richContent { return richContent.sizeThatFits(size) }
    return super.sizeThatFits(size)
  }

  private func spanIndex(in textView: UITextView, at range: NSRange) -> Double? {
    let text = textView.attributedText
    guard let text, range.location < text.length else { return nil }
    let index = text.attribute(.nitroLinkSpanIndex, at: range.location, effectiveRange: nil) as? Int
    return index.map(Double.init)
  }

  private func follow(_ index: Double) {
    do {
      try linkHandler?.callSync(index)
    } catch {
      UIErrorHandler.report(error)
    }
  }

  @available(iOS 17.0, *)
  func textView(_ textView: UITextView, primaryActionFor textItem: UITextItem, defaultAction: UIAction) -> UIAction? {
    guard linkHandler != nil, case .link = textItem.content,
          let index = spanIndex(in: textView, at: textItem.range) else { return defaultAction }
    return UIAction { [weak self] _ in self?.follow(index) }
  }

  func textView(_ textView: UITextView, shouldInteractWith url: URL, in characterRange: NSRange,
                interaction: UITextItemInteraction) -> Bool {
    guard linkHandler != nil, interaction == .invokeDefaultAction,
          let index = spanIndex(in: textView, at: characterRange) else { return true }
    follow(index)
    return false
  }
}
