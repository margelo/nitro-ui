internal import UIKit

final class NativeListView: UIView {
  let collectionView = NativeListCollectionView()
  var onLayoutNeeded: (() -> Void)?

  init() {
    super.init(frame: .zero)
    addSubview(collectionView)
    // Safe-area insets change the space left for the cells.
    collectionView.onCrossAxisInsetChange = { [weak self] in
      self?.onLayoutNeeded?()
    }
  }

  required init?(coder: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    guard collectionView.frame != bounds else { return }
    onLayoutNeeded?()
  }
}
