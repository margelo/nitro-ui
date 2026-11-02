internal import Foundation
internal import NitroModules
internal import UIKit
internal import yoga

final class HybridTextInput<InputView: UIView & NativeTextInput>: HybridTextInputSpec {
  typealias AllowedChildrenType = Never

  let view: InputView
  let yogaNode = YGNode()
  var parentReference: (any HybridViewSpec)?
  let multiline: Bool

  private var pendingText: String?
  private var isApplyingText = false
  private var lastText = ""
  private var lastIsComposing = false
  private var listeners: [UUID: any Callback<TextInputChange, Void>] = [:]

  init(view: InputView, multiline: Bool) throws {
    self.view = view
    self.multiline = multiline
    try super.init()
    view.font = .systemFont(ofSize: 17)
    view.backgroundColor = .clear
    view.observeTextChanges { [weak self] in self?.didChangeText() }
  }

  var text: String {
    return view.inputText
  }

  var placeholder: String? {
    get { return view.placeholder }
    set { view.placeholder = newValue }
  }

  var isFocused: Bool {
    return view.isFirstResponder
  }

  func setText(text: String) throws {
    if self.text == text {
      pendingText = nil
      return
    }
    if view.markedTextRange != nil {
      pendingText = text
      return
    }
    pendingText = nil

    isApplyingText = true
    defer { isApplyingText = false }

    let selection = view.selectedTextRange
    let startOffset = selection.map { view.offset(from: view.beginningOfDocument, to: $0.start) }
    let endOffset = selection.map { view.offset(from: view.beginningOfDocument, to: $0.end) }
    view.inputText = text
    if let startOffset, let endOffset {
      let length = text.utf16.count
      let start = min(startOffset, length)
      let end = min(endOffset, length)
      if let startPosition = view.position(from: view.beginningOfDocument, offset: start),
         let endPosition = view.position(from: view.beginningOfDocument, offset: end) {
        view.selectedTextRange = view.textRange(from: startPosition, to: endPosition)
      }
    }
    view.updatePlaceholder()
    lastText = text
    lastIsComposing = false
  }

  func focus() throws -> Bool {
    return view.becomeFirstResponder()
  }

  func blur() throws -> Bool {
    view.resignFirstResponder()
    return view.isFirstResponder == false
  }

  func setFrame(frame: Frame) throws {
    let top = contentInset(for: .top)
    let left = contentInset(for: .left)
    let bottom = contentInset(for: .bottom)
    let right = contentInset(for: .right)
    view.contentInsets = UIEdgeInsets(top: top, left: left, bottom: bottom, right: right)
    view.bounds.size = CGSize(width: frame.width, height: frame.height)
    view.center = CGPoint(x: frame.x + frame.width / 2, y: frame.y + frame.height / 2)
  }

  private func contentInset(for edge: YGEdge) -> CGFloat {
    let border = YGNodeLayoutGetBorder(yogaNode.ref, edge)
    let padding = YGNodeLayoutGetPadding(yogaNode.ref, edge)
    return CGFloat(border + padding)
  }

  func addOnTextChangedListener(listener: any Callback<TextInputChange, Void>) throws -> ListenerSubscription {
    let id = UUID()
    listeners[id] = listener
    let remove: any Callback<(), Void> = .native { [weak self] in
      self?.listeners.removeValue(forKey: id)
    }
    return ListenerSubscription(remove: remove)
  }

  private func didChangeText() {
    guard isApplyingText == false else { return }
    view.updatePlaceholder()
    let isComposing = view.markedTextRange != nil
    let text = self.text
    guard text != lastText || isComposing != lastIsComposing else { return }
    lastText = text
    lastIsComposing = isComposing
    let change = TextInputChange(text: text, isComposing: isComposing)
    let currentListeners = Array(listeners.values)
    for listener in currentListeners {
      do {
        try listener.callSync(change)
      } catch {
        UIErrorHandler.report(error)
      }
    }
    if view.markedTextRange == nil, let pendingText {
      do {
        try setText(text: pendingText)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }
}
