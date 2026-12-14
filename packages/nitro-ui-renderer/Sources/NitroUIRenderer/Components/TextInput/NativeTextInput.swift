internal import UIKit

/// The UIKit surface shared by the single-line and multiline implementations.
protocol NativeTextInput: UITextInput {
  var inputText: String { get set }
  var placeholder: String? { get set }
  var font: UIFont? { get set }
  var returnKeyType: UIReturnKeyType { get set }
  var contentInsets: UIEdgeInsets { get set }
  var onBeforeTextChange: ((NSRange, String) -> Bool)? { get set }
  /// Handles a Return press and reports whether it was consumed instead of inserting a line break.
  var onReturn: (() -> Bool)? { get set }

  func observeChanges(_ listener: @escaping () -> Void)
  func updatePlaceholder()
}
