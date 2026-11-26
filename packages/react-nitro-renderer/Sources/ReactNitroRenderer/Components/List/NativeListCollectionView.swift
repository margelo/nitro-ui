internal import Dispatch
internal import NitroModules
internal import UIKit

final class NativeListCollectionView: UICollectionView {
  private let flowLayout: NativeListFlowLayout
  private var paging: ListPaging?
  private var pageWidth: CGFloat?
  private var diffableDataSource: UICollectionViewDiffableDataSource<Int, String>!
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

  init() {
    let layout = NativeListFlowLayout()
    layout.minimumLineSpacing = 0
    layout.minimumInteritemSpacing = 0
    flowLayout = layout
    super.init(frame: .zero, collectionViewLayout: layout)
    backgroundColor = .clear
    contentInsetAdjustmentBehavior = .never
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

  func setPaging(index: Int, onSelected: any Callback<Double, Void>) {
    let pages = paging ?? ListPaging(list: self)
    paging = pages
    flowLayout.mirrorsPages = true
    pages.update(index: index, onSelected: onSelected)
  }

  func clearPaging() {
    paging?.close()
    paging = nil
    flowLayout.mirrorsPages = false
  }

  func disconnectRenderer() {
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
    var viewport = frame
    var insets = contentPadding
    var nextPageWidth: CGFloat?
    if paging != nil {
      let width = max(0, frame.width - contentPadding.left - contentPadding.right)
      viewport.origin.x += contentPadding.left
      viewport.size.width = width
      insets.left = 0
      insets.right = 0
      nextPageWidth = width
    }
    let crossAxisChanged = crossAxisSize != nextCrossAxisSize || nextPageWidth != pageWidth
    pageWidth = nextPageWidth
    crossAxisSize = nextCrossAxisSize
    if flowLayout.sectionInset != insets {
      flowLayout.sectionInset = insets
    }
    if let nextPageWidth {
      // A programmatic selection needs the final frame of an offscreen page after rotation.
      let size = CGSize(width: nextPageWidth, height: crossAxisSize)
      if flowLayout.estimatedItemSize != .zero { flowLayout.estimatedItemSize = .zero }
      if flowLayout.itemSize != size { flowLayout.itemSize = size }
    } else if crossAxisChanged || flowLayout.estimatedItemSize != .zero {
      let estimate = isHorizontal
        ? CGSize(width: estimatedItemSize, height: crossAxisSize)
        : CGSize(width: crossAxisSize, height: estimatedItemSize)
      if flowLayout.estimatedItemSize != estimate {
        flowLayout.estimatedItemSize = estimate
      }
    }
    self.frame = viewport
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
      cellRenderer = renderer
      onApplied = completion
      animated = shouldAnimate
    case .clear:
      snapshot = nil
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
    paging?.applyLayout()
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
    paging?.applyLayout()
  }

  func contentSizeChanged(in cell: NativeListCell, from previousSize: CGSize, to size: CGSize) {
    guard bindingCell !== cell else { return }
    let mainAxisChanged = isHorizontal ? size.width != previousSize.width : size.height != previousSize.height
    guard mainAxisChanged else { return }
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
    let resolvedPageWidth = pageWidth.map { Double($0) }
    var width = resolvedPageWidth ?? item.width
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
