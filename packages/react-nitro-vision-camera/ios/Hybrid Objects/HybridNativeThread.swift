internal import Dispatch
internal import NitroModules

final class HybridNativeThread: HybridNativeThreadSpec {
  let queue: DispatchQueue
  private let currentQueueKey = DispatchSpecificKey<Void>()

  init(queue: DispatchQueue) throws {
    self.queue = queue
    queue.setSpecific(key: currentQueueKey, value: ())
    try super.init()
  }

  deinit {
    queue.setSpecific(key: currentQueueKey, value: nil)
  }

  var id: String {
    return queue.label
  }

  var isCurrent: Bool {
    return DispatchQueue.getSpecific(key: currentQueueKey) != nil
  }

  func runOnThread(task: any Callback<(), Void>) throws {
    queue.async {
      task.callAndForget()
    }
  }
}
