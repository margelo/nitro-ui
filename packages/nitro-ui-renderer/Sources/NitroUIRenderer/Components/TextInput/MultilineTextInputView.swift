internal import UIKit

final class MultilineTextInputView: UITextView, NativeTextInput, UITextViewDelegate, UITextPasteDelegate {
  var onBeforeTextChange: ((NSRange, String) -> Bool)?
  var onReturn: (() -> Bool)?
  private let placeholderLabel = UILabel()
  private var onChange: (() -> Void)?
  private var isPastePending = false

  var inputText: String {
    get { return text ?? "" }
    set { text = newValue }
  }

  var placeholder: String? {
    get { return placeholderLabel.text }
    set {
      placeholderLabel.text = newValue
      accessibilityLabel = newValue
    }
  }

  var contentInsets: UIEdgeInsets {
    get { return textContainerInset }
    set { textContainerInset = newValue }
  }

  func observeChanges(_ listener: @escaping () -> Void) {
    onChange = listener
    delegate = self
    pasteDelegate = self
    textContainer.lineFragmentPadding = 0
    placeholderLabel.font = font
    placeholderLabel.textColor = .placeholderText
    placeholderLabel.isUserInteractionEnabled = false
    placeholderLabel.isAccessibilityElement = false
    addSubview(placeholderLabel)
    updatePlaceholder()
  }

  func updatePlaceholder() {
    placeholderLabel.isHidden = hasText
  }

  override func sizeThatFits(_ size: CGSize) -> CGSize {
    let textSize = super.sizeThatFits(size)
    guard hasText == false else { return textSize }
    let horizontalInsets = contentInsets.left + contentInsets.right
    let verticalInsets = contentInsets.top + contentInsets.bottom
    let availableSize = CGSize(width: size.width - horizontalInsets, height: size.height - verticalInsets)
    let placeholderSize = placeholderLabel.sizeThatFits(availableSize)
    let width = max(textSize.width, placeholderSize.width + horizontalInsets)
    let height = max(textSize.height, placeholderSize.height + verticalInsets)
    return CGSize(width: width, height: height)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    placeholderLabel.font = font
    let width = bounds.width - contentInsets.left - contentInsets.right
    let height = font?.lineHeight ?? 0
    placeholderLabel.frame = CGRect(x: contentInsets.left, y: contentInsets.top,
                                    width: width, height: height)
  }

  func textViewDidChange(_ textView: UITextView) {
    onChange?()
  }

  func textView(_ textView: UITextView, shouldChangeTextIn range: NSRange, replacementText text: String) -> Bool {
    let isPaste = isPastePending
    isPastePending = false
    // A keyboard that confirms composition with Return, such as Japanese or Chinese, never sends "\n" here.
    // A "\n" that arrives while text is marked is a real Return, as with Korean, so it submits and commits first.
    if text == "\n", isPaste == false, onReturn?() == true {
      return false
    }
    return onBeforeTextChange?(range, text) ?? true
  }

  // A pasted or dropped lone line break arrives like a Return press, so tell the two apart.
  // UIKit inserts the combined items as the next text change, in a later main queue block than paste(_:).
  func textPasteConfigurationSupporting(
    _ textPasteConfigurationSupporting: any UITextPasteConfigurationSupporting,
    combineItemAttributedStrings itemStrings: [NSAttributedString],
    for textRange: UITextRange
  ) -> NSAttributedString {
    // Keep UIKit's default, which joins the items without delimiters.
    let combined = NSMutableAttributedString()
    itemStrings.forEach(combined.append)
    isPastePending = combined.length > 0
    return combined
  }

  func textViewDidChangeSelection(_ textView: UITextView) {
    onChange?()
  }
}
