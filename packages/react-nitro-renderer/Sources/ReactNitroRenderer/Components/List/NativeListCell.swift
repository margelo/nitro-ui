internal import UIKit
internal import yoga

final class NativeListCell: UICollectionViewCell {
  let container: HybridView
  var cellId: Double?
  var itemId: String?
  weak var collectionView: NativeListCollectionView?

  override init(frame: CGRect) {
    let contentHost = NativeListContentView()
    container = HybridView(view: contentHost)
    super.init(frame: frame)
    contentHost.cell = self
    contentView.addSubview(contentHost)
  }

  required init?(coder: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  func setLayoutConstraints(width: CGFloat, height: Double?) {
    let node = container.yogaNode.ref
    let yogaWidth = Float(width)
    YGNodeStyleSetWidth(node, yogaWidth)
    if let height {
      let yogaHeight = Float(height)
      YGNodeStyleSetHeight(node, yogaHeight)
    } else {
      YGNodeStyleSetHeightAuto(node)
    }
    let previousHeight = container.view.bounds.height
    let frame = CGRect(x: 0, y: 0, width: width, height: previousHeight)
    container.view.frame = frame
  }

  override func preferredLayoutAttributesFitting(_ layoutAttributes: UICollectionViewLayoutAttributes) -> UICollectionViewLayoutAttributes {
    let attributes = layoutAttributes.copy() as! UICollectionViewLayoutAttributes
    attributes.size = container.view.bounds.size
    return attributes
  }

  func contentHeightChanged() {
    collectionView?.contentHeightChanged(in: self)
  }
}
