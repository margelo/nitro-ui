internal import NitroModules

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
}
