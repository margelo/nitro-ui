internal import NitroModules
internal import UIKit

struct NativeListSnapshot {
  let items: [ListItemDescriptor]
  let itemsById: [String: ListItemDescriptor]
  let indices: [String: Int]

  init(items: [ListItemDescriptor]) throws {
    var itemsById: [String: ListItemDescriptor] = [:]
    var indices: [String: Int] = [:]
    itemsById.reserveCapacity(items.count)
    indices.reserveCapacity(items.count)
    for (index, item) in items.enumerated() {
      guard itemsById[item.id] == nil else {
        throw RuntimeError("ListView snapshot contains a duplicate item identifier: \(item.id)")
      }
      itemsById[item.id] = item
      indices[item.id] = index
    }
    self.items = items
    self.itemsById = itemsById
    self.indices = indices
  }

  func appendSections(to snapshot: inout NSDiffableDataSourceSnapshot<Int, String>, sectionSize: Int) {
    let lastIndex = max(0, items.count - 1)
    let lastSection = lastIndex / sectionSize
    let sections = Array(0...lastSection)
    snapshot.appendSections(sections)
    for section in sections {
      let start = section * sectionSize
      let end = min(start + sectionSize, items.count)
      let identifiers = items[start..<end].map(\.id)
      snapshot.appendItems(identifiers, toSection: section)
    }
  }
}
