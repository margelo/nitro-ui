internal import NitroModules
internal import Foundation

final class HybridFetchCancellation: HybridFetchCancellationSpec {
  private let lock = NSLock()
  private let tasks = NSHashTable<URLSessionTask>.weakObjects()
  private var isCancelled = false

  var cancelled: Bool {
    lock.lock()
    defer { lock.unlock() }
    return isCancelled
  }

  func attach(_ task: URLSessionTask) {
    lock.lock()
    let alreadyCancelled = isCancelled
    if !alreadyCancelled { tasks.add(task) }
    lock.unlock()
    if alreadyCancelled { task.cancel() }
  }

  func cancel() {
    lock.lock()
    isCancelled = true
    let pending = tasks.allObjects
    tasks.removeAllObjects()
    lock.unlock()
    for task in pending { task.cancel() }
  }
}
