internal import UIKit

final class NativeListContentView: UIView {
  weak var cell: NativeListCell?

  override var bounds: CGRect {
    didSet {
      guard bounds.size != oldValue.size else { return }
      cell?.contentSizeChanged(from: oldValue.size, to: bounds.size)
    }
  }
}
