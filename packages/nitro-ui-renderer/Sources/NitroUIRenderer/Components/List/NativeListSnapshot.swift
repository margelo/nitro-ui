internal import NitroModules

struct NativeListSnapshot {
  let items: [ListItemDescriptor]
  let indices: [String: Int]

  init(items: [ListItemDescriptor]) throws {
    var indices: [String: Int] = [:]
    indices.reserveCapacity(items.count)
    for (index, item) in items.enumerated() {
      guard indices.updateValue(index, forKey: item.id) == nil else {
        throw RuntimeError("ListView snapshot contains a duplicate item identifier: \(item.id)")
      }
    }
    self.items = items
    self.indices = indices
  }
}
