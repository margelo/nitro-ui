internal import UIKit

final class NativeListView: UIView {
  let collectionView = NativeListCollectionView()
  private var previousBounds: CGRect?
  var onLayoutNeeded: (() -> Void)?

  init() {
    super.init(frame: .zero)
    addSubview(collectionView)
  }

  required init?(coder: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    guard previousBounds != bounds else { return }
    previousBounds = bounds
    onLayoutNeeded?()
  }
}
