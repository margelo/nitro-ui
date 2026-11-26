internal import Dispatch
internal import NitroModules
internal import UIKit

final class HybridListView: HybridListViewSpec {
  typealias AllowedChildrenType = Never

  let view = NativeListView()
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  private static let defaultEstimatedItemSize = 44.0
  private var estimatedItemSize = defaultEstimatedItemSize
  private var contentPadding = UIEdgeInsets.zero
  private var pendingUpdate: NativeListUpdate?
  private var pendingFrame: Frame?
  private var isApplyScheduled = false

  var showsVerticalScrollIndicator: Bool {
    get { view.collectionView.showsVerticalScrollIndicator }
    set { view.collectionView.showsVerticalScrollIndicator = newValue }
  }

  var showsHorizontalScrollIndicator: Bool {
    get { view.collectionView.showsHorizontalScrollIndicator }
    set { view.collectionView.showsHorizontalScrollIndicator = newValue }
  }

  override init() throws {
    try super.init()
    view.onLayoutNeeded = { [weak self] in
      self?.scheduleApply()
    }
  }

  func setHorizontal(horizontal: Bool) throws {
    view.collectionView.setHorizontal(horizontal)
  }

  func setEstimatedItemSize(size: Double?) throws {
    let estimate = size ?? Self.defaultEstimatedItemSize
    guard estimatedItemSize != estimate else { return }
    estimatedItemSize = estimate
    scheduleApply()
  }

  func setContentPadding(padding: EdgeInsets) throws {
    guard padding.top.isFinite, padding.top >= 0,
          padding.right.isFinite, padding.right >= 0,
          padding.bottom.isFinite, padding.bottom >= 0,
          padding.left.isFinite, padding.left >= 0 else {
      throw RuntimeError("List contentPadding edges must be finite and non-negative.")
    }
    let insets = UIEdgeInsets(top: padding.top, left: padding.left, bottom: padding.bottom, right: padding.right)
    guard contentPadding != insets else { return }
    contentPadding = insets
    scheduleApply()
  }

  func applySnapshot(
    items: [ListItemDescriptor],
    animated: Bool,
    renderer: any Callback<(Double, any HybridViewSpec, String, Double), Void>,
    onApplied: any Callback<(), Void>
  ) throws {
    let snapshot = try NativeListSnapshot(items: items)
    pendingUpdate = .snapshot(snapshot, animated: animated, renderer: renderer, onApplied: onApplied)
    scheduleApply()
  }

  func observeVisibleCells(percent: Double, milliseconds: Double, callback: (any Callback<[Double], Void>)?) throws {
    guard (0...100).contains(percent), milliseconds.isFinite, milliseconds >= 0 else {
      throw RuntimeError("Invalid visible item threshold or duration.")
    }
    let list = view.collectionView
    if let observer = list.visibilityObserver, let callback, observer.percent == percent, observer.milliseconds == milliseconds {
      observer.callback = callback
      return
    }
    list.visibilityObserver?.reset()
    list.visibilityObserver = nil
    if let callback {
      let observer = ListVisibilityObserver(list: list, percent: percent, milliseconds: milliseconds, callback: callback)
      list.visibilityObserver = observer
      observer.layoutChanged()
    }
  }

  func clearDataSource() throws {
    view.collectionView.disconnectRenderer()
    pendingUpdate = .clear
    scheduleApply()
  }

  func setFrame(frame: Frame) throws {
    pendingFrame = frame
    scheduleApply()
  }

  private func scheduleApply() {
    guard isApplyScheduled == false else { return }
    isApplyScheduled = true
    // Collection layout can request React cells, so it must run after the current commit returns.
    DispatchQueue.main.async { [weak self] in
      self?.applyPendingUpdates()
    }
  }

  private func applyPendingUpdates() {
    isApplyScheduled = false
    if let frame = pendingFrame {
      pendingFrame = nil
      view.bounds.size = CGSize(width: frame.width, height: frame.height)
      view.center = CGPoint(x: frame.x + frame.width / 2, y: frame.y + frame.height / 2)
    }

    let collectionView = view.collectionView
    let crossAxisChanged = collectionView.updateFrame(
      view.bounds, estimatedItemSize: estimatedItemSize, contentPadding: contentPadding
    )
    if let update = pendingUpdate {
      pendingUpdate = nil
      collectionView.apply(update, crossAxisChanged: crossAxisChanged)
    } else {
      collectionView.updateContentLayout(crossAxisChanged: crossAxisChanged)
    }
  }
}
