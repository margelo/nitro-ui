internal import NitroModules
internal import UIKit

final class ListPaging: NSObject, UICollectionViewDelegate {
  private weak var list: UICollectionView?
  private var callback: (any Callback<Double, Void>)?
  private var requestedIndex = 0
  private var destination: Int?
  private var selected: Int?
  private var previousWidth: CGFloat = 0

  init(list: UICollectionView) {
    self.list = list
    super.init()
    list.isPagingEnabled = true
    list.delegate = self
  }

  func update(index: Int, onSelected: any Callback<Double, Void>) {
    if callback == nil || index != requestedIndex { destination = index }
    requestedIndex = index
    callback = onSelected
  }

  func applyLayout() {
    guard let list, list.numberOfSections > 0 else { return }
    let count = list.numberOfItems(inSection: 0)
    let width = list.bounds.width
    guard count > 0, width > 0 else { return }
    let resized = width != previousWidth
    previousWidth = width
    var next = destination
    if next == nil, resized || (selected ?? 0) >= count { next = selected ?? 0 }
    guard let next else { return }
    destination = nil
    let index = min(next, count - 1)
    let path = IndexPath(item: index, section: 0)
    let animated = !resized && selected != nil && selected != index
    list.scrollToItem(at: path, at: .centeredHorizontally, animated: animated)
    if !animated { report() }
  }

  func scrollViewDidEndDecelerating(_ scrollView: UIScrollView) { report() }
  func scrollViewDidEndScrollingAnimation(_ scrollView: UIScrollView) { report() }
  func scrollViewDidEndDragging(_ scrollView: UIScrollView, willDecelerate decelerate: Bool) {
    if !decelerate { report() }
  }

  private func report() {
    guard let list, !list.isTracking, !list.isDecelerating else { return }
    let center = CGPoint(x: list.bounds.midX, y: list.bounds.midY)
    guard let path = list.indexPathForItem(at: center), path.item != selected else { return }
    selected = path.item
    do { try callback?.callSync(Double(path.item)) }
    catch { UIErrorHandler.report(error) }
  }

  func close() {
    callback = nil
    list?.delegate = nil
    list?.isPagingEnabled = false
  }
}

final class NativeListFlowLayout: UICollectionViewFlowLayout {
  var mirrorsPages = false
  override var flipsHorizontallyInOppositeLayoutDirection: Bool {
    mirrorsPages || super.flipsHorizontallyInOppositeLayoutDirection
  }
}
