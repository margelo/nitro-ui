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

  func setLayoutConstraints(width: Double?, height: Double?) {
    let node = container.yogaNode.ref
    var size = container.view.bounds.size
    if let width {
      let yogaWidth = Float(width)
      YGNodeStyleSetWidth(node, yogaWidth)
      size.width = width
    } else {
      YGNodeStyleSetWidthAuto(node)
    }
    if let height {
      let yogaHeight = Float(height)
      YGNodeStyleSetHeight(node, yogaHeight)
      size.height = height
    } else {
      YGNodeStyleSetHeightAuto(node)
    }
    let frame = CGRect(origin: .zero, size: size)
    container.view.frame = frame
  }

  override func preferredLayoutAttributesFitting(_ layoutAttributes: UICollectionViewLayoutAttributes) -> UICollectionViewLayoutAttributes {
    let attributes = layoutAttributes.copy() as! UICollectionViewLayoutAttributes
    var size = container.view.bounds.size
    if let collectionView, collectionView.isHorizontal {
      // Reserve a full-height slot so shorter content still occupies a separate column.
      size.height = collectionView.bounds.height
    }
    attributes.size = size
    return attributes
  }

  func contentSizeChanged(from previousSize: CGSize, to size: CGSize) {
    collectionView?.contentSizeChanged(in: self, from: previousSize, to: size)
  }
}
