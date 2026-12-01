internal import UIKit

extension UITextInput {
  func textRangeOffsets(_ range: UITextRange?) -> TextRange? {
    guard let range else { return nil }
    let startOffset = offset(from: beginningOfDocument, to: range.start)
    let endOffset = offset(from: beginningOfDocument, to: range.end)
    let start = Double(startOffset)
    let end = Double(endOffset)
    return TextRange(start: start, end: end)
  }
}
