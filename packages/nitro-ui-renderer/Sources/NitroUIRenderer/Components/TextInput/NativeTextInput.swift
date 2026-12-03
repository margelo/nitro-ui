internal import UIKit

/// The UIKit surface shared by the single-line and multiline implementations.
protocol NativeTextInput: UITextInput {
  var inputText: String { get set }
  var placeholder: String? { get set }
  var placeholderColor: UIColor? { get set }
  var font: UIFont? { get set }
  var textColor: UIColor? { get set }
  var contentInsets: UIEdgeInsets { get set }

  func observeChanges(_ listener: @escaping () -> Void)
  func updatePlaceholder()
}
