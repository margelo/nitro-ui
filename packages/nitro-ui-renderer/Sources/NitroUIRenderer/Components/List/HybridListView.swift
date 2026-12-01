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
  private var onRefresh: (any Callback<(), Void>)?
  private var pendingUpdate: NativeListUpdate?
  private var pendingFrame: Frame?
  private var scheduledApply: DispatchWorkItem?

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

  func setAnchorItemId(id: String?, alignment: Double?) throws {
    let fraction = CGFloat(alignment ?? 0)
    view.collectionView.setAnchorItemId(id, alignment: fraction)
  }

  func setRefreshControl(onRefresh: any Callback<(), Void>, refreshing: Bool, offset: Double, tint: Double?) throws {
    let list = view.collectionView
    guard list.isHorizontal == false else { return }
    guard offset.isFinite else { throw RuntimeError("List refresh indicator offset must be finite.") }
    self.onRefresh = onRefresh
    let control: UIRefreshControl
    if let current = list.refreshControl {
      control = current
    } else {
      control = UIRefreshControl()
      let pull = UIAction { [weak self] _ in
        do {
          try self?.onRefresh?.callSync(())
        } catch {
          UIErrorHandler.report(error)
        }
      }
      control.addAction(pull, for: .valueChanged)
      list.alwaysBounceVertical = true
      list.refreshControl = control
    }
    control.bounds.origin.y = -offset
    if let tint {
      guard let rgba = UInt32(exactly: tint) else { throw RuntimeError("Invalid refresh indicator color.") }
      control.tintColor = UIColor(rgba: rgba)
    } else {
      control.tintColor = nil
    }
    if refreshing && control.isRefreshing == false {
      control.beginRefreshing()
    } else if refreshing == false && control.isRefreshing {
      control.endRefreshing()
    }
  }

  func clearRefreshControl() throws {
    onRefresh = nil
    let list = view.collectionView
    guard let control = list.refreshControl else { return }
    control.endRefreshing()
    list.refreshControl = nil
    list.alwaysBounceVertical = false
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
    onApplied: any Callback<(), Void>,
    scheduleOnMount: (any Callback<any Callback<(), Void>, Void>)?
  ) throws {
    let snapshot = try NativeListSnapshot(items: items)
    pendingUpdate = .snapshot(snapshot, animated: animated, renderer: renderer, onApplied: onApplied)
    if let scheduleOnMount {
      // The first frame can already have an apply queued before React attaches the List ref.
      scheduledApply?.cancel()
      let work = makeScheduledApply()
      let apply: any Callback<(), Void> = .native { [weak work] in work?.perform() }
      do {
        try scheduleOnMount.callSync(apply)
      } catch {
        if scheduledApply === work { scheduledApply = nil }
        throw error
      }
    } else {
      scheduleApply()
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
    guard scheduledApply == nil else { return }
    let work = makeScheduledApply()
    DispatchQueue.main.async(execute: work)
  }

  private func makeScheduledApply() -> DispatchWorkItem {
    let work = DispatchWorkItem { [weak self] in self?.applyPendingUpdates() }
    scheduledApply = work
    return work
  }

  private func applyPendingUpdates() {
    scheduledApply = nil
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
