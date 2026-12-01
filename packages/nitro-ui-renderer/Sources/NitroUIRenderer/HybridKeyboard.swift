internal import Foundation
internal import NitroModules
internal import UIKit

final class HybridKeyboard: HybridKeyboardSpec {
  private let keyboard = KeyboardDismissal.shared

  func dismiss(options: KeyboardDismissOptions?) throws -> any Promise<Void> {
    return keyboard.dismiss(animated: options?.animated ?? true, keepFocus: options?.keepFocus ?? false)
  }
}

final class KeyboardDismissal: NSObject {
  static let shared = KeyboardDismissal()

  private var isVisible = false
  private var pending: [any Promise<Void>] = []
  private var timeout: Timer?
  private var suppressedInput: SuppressedKeyboardInput?

  private override init() {
    super.init()
    let center = NotificationCenter.default
    center.addObserver(self, selector: #selector(willShow), name: UIResponder.keyboardWillShowNotification, object: nil)
    center.addObserver(self, selector: #selector(didHide), name: UIResponder.keyboardDidHideNotification, object: nil)
    center.addObserver(self, selector: #selector(didChangeFrame), name: UIResponder.keyboardDidChangeFrameNotification, object: nil)
  }

  func dismiss(animated: Bool, keepFocus: Bool) -> any Promise<Void> {
    let activeScenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    guard let window = activeScenes.first(where: { $0.activationState == .foregroundActive && $0.keyWindow != nil })?.keyWindow else {
      return .resolved()
    }
    let responder = window.keyboardFirstResponder

    guard isVisible || !pending.isEmpty else {
      if !keepFocus, responder is any UITextInput {
        _ = responder?.resignFirstResponder()
      }
      return .resolved()
    }

    let promise = Promise_void.pending()
    pending.append(promise)
    if timeout == nil {
      let timer = Timer(timeInterval: 5, repeats: false) { [weak self] _ in
        self?.finish(error: RuntimeError("The keyboard did not finish dismissing."))
      }
      timeout = timer
      RunLoop.main.add(timer, forMode: .common)
    }

    let dismiss = {
      guard let responder else { return }
      if keepFocus {
        guard let input = responder as? any KeyboardInput else {
          self.finish(error: RuntimeError("This text input does not support dismissing the keyboard while keeping focus."))
          return
        }
        guard self.suppressedInput?.input !== input else { return }
        self.suppressedInput?.restore()
        let suppression = SuppressedKeyboardInput(input: input) { [weak self] in
          self?.suppressedInput = nil
        }
        self.suppressedInput = suppression
        suppression.hide()
      } else if !responder.resignFirstResponder() {
        self.finish(error: RuntimeError("The focused view refused to resign first responder."))
      }
    }
    if animated {
      dismiss()
    } else {
      UIView.performWithoutAnimation(dismiss)
    }
    return promise
  }

  func restoreInput(for view: UIView) {
    if suppressedInput?.input === view {
      suppressedInput?.restore()
    }
  }

  @objc private func willShow(_ notification: Notification) {
    if keyboardIsOnScreen(notification) == true {
      isVisible = true
    }
  }

  @objc private func didChangeFrame(_ notification: Notification) {
    guard let visible = keyboardIsOnScreen(notification) else { return }
    isVisible = visible
    if !visible { finish() }
  }

  @objc private func didHide(_ notification: Notification) {
    guard notification.userInfo?[UIResponder.keyboardIsLocalUserInfoKey] as? Bool != false else { return }
    isVisible = false
    finish()
  }

  private func keyboardIsOnScreen(_ notification: Notification) -> Bool? {
    guard notification.userInfo?[UIResponder.keyboardIsLocalUserInfoKey] as? Bool != false,
          let frame = notification.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return nil }
    let screen = (notification.object as? UIScreen) ?? UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }.first { $0.activationState == .foregroundActive }?.screen
    return !frame.isEmpty && (screen?.bounds.intersects(frame) ?? true)
  }

  private func finish(error: (any Error)? = nil) {
    timeout?.invalidate()
    timeout = nil
    let promises = pending
    pending.removeAll()
    for promise in promises {
      if let error { promise.reject(error: error) }
      else { promise.resolve() }
    }
  }
}

private extension UIView {
  var keyboardFirstResponder: UIView? {
    if isFirstResponder { return self }
    for view in subviews {
      if let responder = view.keyboardFirstResponder { return responder }
    }
    return nil
  }
}

private protocol KeyboardInput: UIView {
  var inputView: UIView? { get set }
  var inputAccessoryView: UIView? { get set }
}

extension UITextField: KeyboardInput {}
extension UITextView: KeyboardInput {}

/// Temporarily substitutes an empty input view while UIKit leaves the editor focused.
private final class SuppressedKeyboardInput: NSObject, UIGestureRecognizerDelegate {
  private(set) weak var input: (any KeyboardInput)?
  private let originalInputView: UIView?
  private let originalAccessoryView: UIView?
  private let onRestore: () -> Void
  private lazy var revealTap = UITapGestureRecognizer(target: self, action: #selector(reveal))

  init(input: any KeyboardInput, onRestore: @escaping () -> Void) {
    self.input = input
    originalInputView = input.inputView
    originalAccessoryView = input.inputAccessoryView
    self.onRestore = onRestore
    super.init()
  }

  func hide() {
    guard let input else { return }
    revealTap.cancelsTouchesInView = false
    revealTap.delegate = self
    input.addGestureRecognizer(revealTap)
    let endEditing = input is UITextField ? UITextField.textDidEndEditingNotification : UITextView.textDidEndEditingNotification
    NotificationCenter.default.addObserver(self, selector: #selector(didEndEditing), name: endEditing, object: input)
    input.inputView = UIView()
    input.inputAccessoryView = nil
    input.reloadInputViews()
  }

  func restore() {
    NotificationCenter.default.removeObserver(self)
    if let input {
      input.removeGestureRecognizer(revealTap)
      input.inputView = originalInputView
      input.inputAccessoryView = originalAccessoryView
      if input.isFirstResponder { input.reloadInputViews() }
    }
    onRestore()
  }

  @objc private func didEndEditing(_ notification: Notification) {
    restore()
  }

  @objc private func reveal() {
    restore()
  }

  func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool {
    return true
  }
}
