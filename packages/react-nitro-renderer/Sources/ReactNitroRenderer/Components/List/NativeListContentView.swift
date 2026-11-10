internal import UIKit

final class NativeListContentView: UIView {
  weak var cell: NativeListCell?

  override var bounds: CGRect {
    didSet {
      guard bounds.height != oldValue.height else { return }
      cell?.contentHeightChanged()
    }
  }
}
