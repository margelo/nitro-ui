internal import Foundation

/// A value that is read and written from different threads.
final class Locked<Value>: @unchecked Sendable {
  private let lock = NSLock()
  private var storage: Value

  init(_ value: Value) {
    self.storage = value
  }

  var value: Value {
    get {
      return lock.withLock { storage }
    }
    set {
      lock.withLock { storage = newValue }
    }
  }
}
