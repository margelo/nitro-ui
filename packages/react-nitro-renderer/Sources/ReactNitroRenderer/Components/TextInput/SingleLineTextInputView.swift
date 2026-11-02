internal import UIKit

final class SingleLineTextInputView: UITextField, NativeTextInput, UITextFieldDelegate {
  var contentInsets: UIEdgeInsets = .zero
  var onBeforeTextChange: ((NSRange, String) -> Bool)?
  private var onTextChanged: (() -> Void)?

  var inputText: String {
    get { return text ?? "" }
    set { text = newValue }
  }

  func observeTextChanges(_ listener: @escaping () -> Void) {
    onTextChanged = listener
    delegate = self
    let action = UIAction { [weak self] _ in self?.onTextChanged?() }
    addAction(action, for: .editingChanged)
  }

  func updatePlaceholder() {}

  func textField(_ textField: UITextField, shouldChangeCharactersIn range: NSRange, replacementString string: String) -> Bool {
    return onBeforeTextChange?(range, string) ?? true
  }

  func textFieldDidChangeSelection(_ textField: UITextField) {
    onTextChanged?()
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
