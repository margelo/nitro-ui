internal import UIKit

final class SingleLineTextInputView: UITextField, NativeTextInput, UITextFieldDelegate {
  var contentInsets: UIEdgeInsets = .zero
  var onBeforeTextChange: ((NSRange, String) -> Bool)?
  private var onChange: (() -> Void)?
  private var customPlaceholderColor: UIColor?

  override var placeholder: String? {
    didSet { applyPlaceholderColor() }
  }

  var placeholderColor: UIColor? {
    get { return customPlaceholderColor }
    set {
      customPlaceholderColor = newValue
      applyPlaceholderColor()
    }
  }

  private func applyPlaceholderColor() {
    guard let placeholder else {
      attributedPlaceholder = nil
      return
    }
    guard let customPlaceholderColor else {
      attributedPlaceholder = nil
      super.placeholder = placeholder
      return
    }
    attributedPlaceholder = NSAttributedString(string: placeholder, attributes: [.foregroundColor: customPlaceholderColor])
  }

  var inputText: String {
    get { return text ?? "" }
    set { text = newValue }
  }

  func observeChanges(_ listener: @escaping () -> Void) {
    onChange = listener
    delegate = self
    let action = UIAction { [weak self] _ in self?.onChange?() }
    addAction(action, for: .editingChanged)
  }

  func updatePlaceholder() {}

  func textField(_ textField: UITextField, shouldChangeCharactersIn range: NSRange, replacementString string: String) -> Bool {
    return onBeforeTextChange?(range, string) ?? true
  }

  func textFieldDidChangeSelection(_ textField: UITextField) {
    onChange?()
  }

  override func textRect(forBounds bounds: CGRect) -> CGRect {
    return bounds.inset(by: contentInsets)
  }

  override func editingRect(forBounds bounds: CGRect) -> CGRect {
    return bounds.inset(by: contentInsets)
  }

  override func placeholderRect(forBounds bounds: CGRect) -> CGRect {
    return bounds.inset(by: contentInsets)
  }
}
