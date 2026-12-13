internal import Dispatch
internal import NitroModules
internal import UIKit

final class NativeListCollectionView: UICollectionView, UICollectionViewDelegate {
  private let flowLayout: UICollectionViewFlowLayout
  private var diffableDataSource: UICollectionViewDiffableDataSource<Int, String>!
  private var anchorId: String?
  private var anchorAlignment: CGFloat = 0
  private var snapshot: NativeListSnapshot?
  // UIKit can request outgoing identifiers until an animated snapshot finishes.
  private var outgoing: [String: (item: ListItemDescriptor, index: Int?)] = [:]
  private var registeredTypes: Set<String> = []
  private var nextCellId = 0.0
  private var cellRenderer: (any Callback<(Double, any HybridViewSpec, String, Double), Void>)?
  private var onApplied: (any Callback<(), Void>)?
  private var applyGeneration = 0
  private weak var bindingCell: NativeListCell?
  private var hasScheduledLayoutInvalidation = false
  private(set) var crossAxisSize: CGFloat = 0
  var onScroll: (any Callback<ScrollEvent, Void>)?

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

  func scrollViewDidScroll(_ scrollView: UIScrollView) {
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
    anchorId = nil
    applyGeneration += 1
    cellRenderer = nil
    onApplied = nil
    disconnectItems()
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
      // Keep at most one descriptor per removed ID across overlapping applies.
      if let snapshot {
        for (index, item) in snapshot.items.enumerated() where target.indices[item.id] == nil {
          outgoing[item.id] = (item, index)
        }
      }
      var reconfiguredIds: [String] = []
      for (index, item) in target.items.enumerated() {
        if registeredTypes.insert(item.type).inserted {
          register(NativeListCell.self, forCellWithReuseIdentifier: item.type)
        }
        if retainedIds.contains(item.id) {
          let oldIndex = snapshot?.indices[item.id]
          if crossAxisChanged || oldIndex != index || snapshot?.items[index] != item {
            reconfiguredIds.append(item.id)
          }
        }
      }
      let identifiers = target.items.map { $0.id }
      nativeSnapshot.appendItems(identifiers)
      nativeSnapshot.reconfigureItems(reconfiguredIds)
      snapshot = target
      cellRenderer = renderer
      onApplied = completion
      animated = shouldAnimate
    case .clear:
      disconnectItems()
      cellRenderer = nil
      onApplied = nil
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
    outgoing.removeAll()
    let completion = onApplied
    onApplied = nil
    do {
      try completion?.callSync(())
    } catch {
      UIErrorHandler.report(error)
    }
  }

  private func lookup(_ id: String) -> (item: ListItemDescriptor, index: Int?)? {
    if let snapshot, let index = snapshot.indices[id] {
      return (snapshot.items[index], index)
    }
    return outgoing[id]
  }

  private func disconnectItems() {
    // UIKit can still ask for constraints, but the previous renderer is gone.
    for id in outgoing.keys { outgoing[id]?.index = nil }
    if let snapshot {
      for item in snapshot.items { outgoing[item.id] = (item, nil) }
    }
    snapshot = nil
  }

  private func makeCell(at indexPath: IndexPath, itemId: String) -> UICollectionViewCell {
    guard let item = lookup(itemId)?.item else {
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
    guard let (item, index) = lookup(itemId) else { return }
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
    guard let cellRenderer, let cellId = cell.cellId, let index else { return }
    let itemIndex = Double(index)
    let arguments: (Double, any HybridViewSpec, String, Double) = (cellId, cell.container, itemId, itemIndex)
    do {
      try cellRenderer.callSync(arguments)
    } catch {
      UIErrorHandler.report(error)
    }
  }
}
