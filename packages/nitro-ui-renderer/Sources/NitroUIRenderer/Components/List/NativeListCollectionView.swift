internal import Dispatch
internal import NitroModules
internal import UIKit

/// What the pinned copy of a sticky row was last rendered with.
private struct StickyBinding: Equatable {
  let item: ListItemDescriptor
  let index: Int
  let crossAxisSize: CGFloat
}

final class NativeListCollectionView: UICollectionView, UICollectionViewDelegate {
  private let flowLayout: UICollectionViewFlowLayout
  private var diffableDataSource: UICollectionViewDiffableDataSource<Int, String>!
  private var anchorId: String?
  private var anchorAlignment: CGFloat = 0
  private var snapshot: NativeListSnapshot?
  // UIKit can request outgoing identifiers until an animated snapshot finishes.
  private var itemsById: [String: ListItemDescriptor] = [:]
  private var indices: [String: Int] = [:]
  private var renderableIds: Set<String> = []
  private var registeredTypes: Set<String> = []
  private var nextCellId = 0.0
  private var cellRenderer: (any Callback<(Double, any HybridViewSpec, String, Double), Void>)?
  private var onApplied: (any Callback<(), Void>)?
  private var applyGeneration = 0
  private weak var bindingCell: NativeListCell?
  private var hasScheduledLayoutInvalidation = false
  private(set) var crossAxisSize: CGFloat = 0
  var onScroll: (any Callback<ScrollEvent, Void>)?
  private var startObserver: NativeListEdgeObserver?
  private var endObserver: NativeListEdgeObserver?
  private var hasScheduledEdgeCheck = false
  private var stickyIds: [String] = []
  // Snapshot indices of the sticky rows, in order.
  private var stickyIndices: [Int] = []
  // Draws the pinned row above the cells. It is bound through the same renderer as a cell.
  private var stickyCell: NativeListCell?
  private var stickyBinding: StickyBinding?

  init() {
    let layout = UICollectionViewFlowLayout()
    layout.minimumLineSpacing = 0
    layout.minimumInteritemSpacing = 0
    flowLayout = layout
    super.init(frame: .zero, collectionViewLayout: layout)
    backgroundColor = .clear
    contentInsetAdjustmentBehavior = .never
    delegate = self
    diffableDataSource = UICollectionViewDiffableDataSource<Int, String>(collectionView: self) { [weak self] _, indexPath, itemId in
      return self?.makeCell(at: indexPath, itemId: itemId)
    }
  }

  required init?(coder: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  var isHorizontal: Bool {
    return flowLayout.scrollDirection == .horizontal
  }

  func setHorizontal(_ horizontal: Bool) {
    flowLayout.scrollDirection = horizontal ? .horizontal : .vertical
  }

  func setAnchorItemId(_ id: String?, alignment: CGFloat) {
    anchorAlignment = alignment
    anchorId = id
    setNeedsLayout()
  }

  func setStickyItemIds(_ ids: [String]) {
    stickyIds = ids
    updateStickyIndices()
    setNeedsLayout()
  }

  private func updateStickyIndices() {
    let indices = snapshot?.indices ?? [:]
    stickyIndices = stickyIds.compactMap { indices[$0] }.sorted()
  }

  private func stickyAttributes(at position: Int) -> UICollectionViewLayoutAttributes? {
    guard stickyIndices.indices.contains(position), numberOfSections > 0 else { return nil }
    let index = stickyIndices[position]
    // UIKit can still hold the previous rows while a snapshot is applying.
    guard index < numberOfItems(inSection: 0) else { return nil }
    let indexPath = IndexPath(item: index, section: 0)
    return flowLayout.layoutAttributesForItem(at: indexPath)
  }

  /// The position in `stickyIndices` of the last sticky row whose top edge has scrolled past `top`.
  private func pinnedStickyPosition(at top: CGFloat) -> Int? {
    var low = 0
    var high = stickyIndices.count
    while low < high {
      let middle = (low + high) / 2
      guard let attributes = stickyAttributes(at: middle) else { return nil }
      if attributes.frame.minY < top {
        low = middle + 1
      } else {
        high = middle
      }
    }
    return low == 0 ? nil : low - 1
  }

  private func updateStickyCell() {
    let top = contentOffset.y
    guard isHorizontal == false, stickyIndices.isEmpty == false, cellRenderer != nil,
          let position = pinnedStickyPosition(at: top),
          let attributes = stickyAttributes(at: position),
          let itemId = diffableDataSource.itemIdentifier(for: attributes.indexPath),
          let item = itemsById[itemId] else {
      // The copy leaves the view tree while no row is pinned.
      stickyCell?.removeFromSuperview()
      return
    }
    let cell: NativeListCell
    if let stickyCell {
      cell = stickyCell
    } else {
      cell = NativeListCell(frame: .zero)
      cell.cellId = nextCellId
      nextCellId += 1
      cell.collectionView = self
      cell.layer.zPosition = 1
      stickyCell = cell
    }
    if cell.superview !== self {
      addSubview(cell)
    }
    let binding = StickyBinding(item: item, index: attributes.indexPath.item, crossAxisSize: crossAxisSize)
    if stickyBinding != binding {
      cell.itemId = itemId
      bind(cell, itemId: itemId)
      stickyBinding = binding
    }
    var frame = attributes.frame
    let height = cell.container.view.bounds.height
    if height > 0 {
      frame.size.height = height
    }
    frame.origin.y = top
    if let next = stickyAttributes(at: position + 1) {
      frame.origin.y = min(top, next.frame.minY - frame.height)
    }
    cell.frame = frame
  }

  func setOnStartReached(threshold: CGFloat, callback: (any Callback<Double, Void>)?) {
    startObserver = callback.map { NativeListEdgeObserver(threshold: threshold, callback: $0, replacing: startObserver) }
    scheduleEdgeCheck()
  }

  func setOnEndReached(threshold: CGFloat, callback: (any Callback<Double, Void>)?) {
    endObserver = callback.map { NativeListEdgeObserver(threshold: threshold, callback: $0, replacing: endObserver) }
    scheduleEdgeCheck()
  }

  // Scrolling, layout and snapshots all move the edges. Layout can run inside a React commit,
  // so the check runs after it, once for all changes of this turn.
  private func scheduleEdgeCheck() {
    guard startObserver != nil || endObserver != nil, hasScheduledEdgeCheck == false else { return }
    hasScheduledEdgeCheck = true
    DispatchQueue.main.async { [weak self] in
      guard let self else { return }
      self.hasScheduledEdgeCheck = false
      self.checkEdges()
    }
  }

  private func checkEdges() {
    // An applying snapshot reports its own row count once it has finished.
    guard onApplied == nil else { return }
    let count = snapshot?.items.count ?? 0
    guard count > 0 else {
      startObserver?.reset()
      endObserver?.reset()
      return
    }
    let viewport = isHorizontal ? bounds.width : bounds.height
    let length = isHorizontal ? contentSize.width : contentSize.height
    guard viewport > 0, length > 0 else { return }
    let offset = isHorizontal ? contentOffset.x : contentOffset.y
    let leading = max(0, offset)
    let trailing = max(0, length - viewport - offset)
    let flipped = flowLayout.flipsHorizontallyInOppositeLayoutDirection
    let reversed = isHorizontal && flipped && effectiveUserInterfaceLayoutDirection == .rightToLeft
    let start = reversed ? trailing : leading
    let end = reversed ? leading : trailing
    // The callbacks can replace the observers, so each one is read again after its state is stored.
    let pixel = 1 / traitCollection.displayScale
    if startObserver?.reaches(distance: start, viewport: viewport, count: count, tolerance: pixel) == true {
      report(start, to: startObserver)
    }
    if endObserver?.reaches(distance: end, viewport: viewport, count: count, tolerance: pixel) == true {
      report(end, to: endObserver)
    }
  }

  private func report(_ distance: CGFloat, to observer: NativeListEdgeObserver?) {
    do {
      try observer?.callback.callSync(distance)
    } catch {
      UIErrorHandler.report(error)
    }
  }

  func scrollViewDidScroll(_ scrollView: UIScrollView) {
    scheduleEdgeCheck()
    guard let onScroll else { return }
    ScrollEventDelegate.report(scrollView, to: onScroll)
  }

  func scrollViewWillBeginDragging(_ scrollView: UIScrollView) {
    anchorId = nil
  }

  func scrollViewShouldScrollToTop(_ scrollView: UIScrollView) -> Bool {
    anchorId = nil
    return true
  }

  // A cell can resize after its snapshot has finished applying. If it precedes the anchor,
  // the anchor's frame can move without another snapshot. Read the frame after UIKit lays out
  // the cells so the anchor stays aligned through those later size changes.
  override func layoutSubviews() {
    super.layoutSubviews()
    scheduleEdgeCheck()
    defer { updateStickyCell() }
    guard let anchorId, bounds.width > 0, bounds.height > 0,
          let indexPath = diffableDataSource.indexPath(for: anchorId),
          let attributes = flowLayout.layoutAttributesForItem(at: indexPath) else { return }
    let insets = flowLayout.sectionInset
    let extent: CGFloat
    let desired: CGFloat
    if isHorizontal {
      extent = contentSize.width - bounds.width
      let viewport = bounds.width - insets.left - insets.right
      let shift = (viewport - attributes.frame.width) * anchorAlignment
      if effectiveUserInterfaceLayoutDirection == .rightToLeft {
        desired = attributes.frame.maxX + insets.right - bounds.width + shift
      } else {
        desired = attributes.frame.minX - insets.left - shift
      }
    } else {
      extent = contentSize.height - bounds.height
      let viewport = bounds.height - insets.top - insets.bottom
      let shift = (viewport - attributes.frame.height) * anchorAlignment
      desired = attributes.frame.minY - insets.top - shift
    }
    let maximum = max(0, extent)
    let nonnegative = max(0, desired)
    let offset = min(maximum, nonnegative)
    let previous = isHorizontal ? contentOffset.x : contentOffset.y
    let difference = abs(offset - previous)
    guard difference >= 1 / traitCollection.displayScale else { return }
    if isHorizontal {
      contentOffset.x = offset
    } else {
      contentOffset.y = offset
    }
  }

  func disconnectRenderer() {
    startObserver?.reset()
    endObserver?.reset()
    stickyBinding = nil
    stickyCell?.removeFromSuperview()
    anchorId = nil
    applyGeneration += 1
    cellRenderer = nil
    onApplied = nil
    snapshot = nil
    renderableIds.removeAll()
  }

  func updateFrame(_ frame: CGRect, estimatedItemSize: Double, contentPadding: UIEdgeInsets) -> Bool {
    let availableSize = isHorizontal
      ? frame.height - contentPadding.top - contentPadding.bottom
      : frame.width - contentPadding.left - contentPadding.right
    let nextCrossAxisSize = max(0, availableSize)
    let crossAxisChanged = crossAxisSize != nextCrossAxisSize
    crossAxisSize = nextCrossAxisSize
    if flowLayout.sectionInset != contentPadding {
      flowLayout.sectionInset = contentPadding
    }
    let previousEstimate = flowLayout.estimatedItemSize
    if crossAxisChanged || previousEstimate != .zero {
      let estimate = isHorizontal
        ? CGSize(width: estimatedItemSize, height: crossAxisSize)
        : CGSize(width: crossAxisSize, height: estimatedItemSize)
      if estimate != previousEstimate {
        flowLayout.estimatedItemSize = estimate
      }
    }
    self.frame = frame
    return crossAxisChanged
  }

  func apply(_ update: NativeListUpdate, crossAxisChanged: Bool) {
    applyGeneration += 1
    let generation = applyGeneration
    var nativeSnapshot = NSDiffableDataSourceSnapshot<Int, String>()
    nativeSnapshot.appendSections([0])
    let animated: Bool
    switch update {
    case .snapshot(let target, let shouldAnimate, let renderer, let completion):
      let currentSnapshot = diffableDataSource.snapshot()
      let currentIds = currentSnapshot.itemIdentifiers
      let retainedIds = Set(currentIds)
      var reconfiguredIds: [String] = []
      for item in target.items {
        if registeredTypes.insert(item.type).inserted {
          register(NativeListCell.self, forCellWithReuseIdentifier: item.type)
        }
        if retainedIds.contains(item.id) {
          let oldItem = snapshot?.itemsById[item.id]
          let oldIndex = snapshot?.indices[item.id]
          let indexChanged = oldIndex != target.indices[item.id]
          if crossAxisChanged || oldItem != item || indexChanged {
            reconfiguredIds.append(item.id)
          }
        }
        itemsById[item.id] = item
        indices[item.id] = target.indices[item.id]
        renderableIds.insert(item.id)
      }
      let identifiers = target.items.map { $0.id }
      nativeSnapshot.appendItems(identifiers)
      nativeSnapshot.reconfigureItems(reconfiguredIds)
      snapshot = target
      updateStickyIndices()
      cellRenderer = renderer
      onApplied = completion
      animated = shouldAnimate
    case .clear:
      snapshot = nil
      updateStickyIndices()
      cellRenderer = nil
      onApplied = nil
      renderableIds.removeAll()
      animated = false
    }
    if crossAxisChanged {
      flowLayout.invalidateLayout()
    }
    diffableDataSource.apply(nativeSnapshot, animatingDifferences: animated) { [weak self] in
      self?.snapshotApplied(generation: generation)
    }
    layoutIfNeeded()
  }

  func updateContentLayout(crossAxisChanged: Bool) {
    if crossAxisChanged {
      for visibleCell in visibleCells {
        guard let cell = visibleCell as? NativeListCell, let itemId = cell.itemId else { continue }
        bind(cell, itemId: itemId)
      }
      flowLayout.invalidateLayout()
    }
    layoutIfNeeded()
  }

  func contentSizeChanged(in cell: NativeListCell, from previousSize: CGSize, to size: CGSize) {
    guard bindingCell !== cell else { return }
    if cell === stickyCell {
      // The pinned copy is outside the flow layout. Its frame follows its content in the next layout.
      setNeedsLayout()
      return
    }
    let mainAxisChanged = isHorizontal ? size.width != previousSize.width : size.height != previousSize.height
    guard mainAxisChanged else { return }
    if LayoutRequests.shared.isRunning {
      // A native view resized the cell outside a React commit. The row has to get its new size in the commit that
      // draws the cell's new content. UIKit sizes the cells in its next layout, after this pass.
      flowLayout.invalidateLayout()
      return
    }
    guard hasScheduledLayoutInvalidation == false else { return }
    hasScheduledLayoutInvalidation = true
    // UIKit sizes cells after the React commit updates their bounds.
    DispatchQueue.main.async { [weak self] in
      guard let self else { return }
      self.hasScheduledLayoutInvalidation = false
      self.flowLayout.invalidateLayout()
    }
  }

  private func snapshotApplied(generation: Int) {
    guard applyGeneration == generation else { return }
    if let snapshot {
      itemsById = snapshot.itemsById
      indices = snapshot.indices
      renderableIds = Set(snapshot.indices.keys)
    } else {
      itemsById.removeAll()
      indices.removeAll()
    }
    let completion = onApplied
    onApplied = nil
    scheduleEdgeCheck()
    do {
      try completion?.callSync(())
    } catch {
      UIErrorHandler.report(error)
    }
  }

  private func makeCell(at indexPath: IndexPath, itemId: String) -> UICollectionViewCell {
    guard let item = itemsById[itemId] else {
      fatalError("ListView requested an item outside its native snapshot: \(itemId)")
    }
    let dequeuedCell = dequeueReusableCell(withReuseIdentifier: item.type, for: indexPath)
    let cell = dequeuedCell as! NativeListCell
    if cell.cellId == nil {
      cell.cellId = nextCellId
      nextCellId += 1
    }
    cell.itemId = itemId
    cell.collectionView = self
    bind(cell, itemId: itemId)
    return cell
  }

  private func bind(_ cell: NativeListCell, itemId: String) {
    guard let item = itemsById[itemId] else { return }
    bindingCell = cell
    defer { bindingCell = nil }
    var width = item.width
    var height = item.height
    if isHorizontal {
      height = height ?? Double(crossAxisSize)
    } else {
      width = width ?? Double(crossAxisSize)
    }
    cell.setLayoutConstraints(width: width, height: height)
    guard renderableIds.contains(itemId), let cellRenderer, let cellId = cell.cellId, let index = indices[itemId] else { return }
    let itemIndex = Double(index)
    let arguments: (Double, any HybridViewSpec, String, Double) = (cellId, cell.container, itemId, itemIndex)
    do {
      try cellRenderer.callSync(arguments)
    } catch {
      UIErrorHandler.report(error)
    }
  }
}
