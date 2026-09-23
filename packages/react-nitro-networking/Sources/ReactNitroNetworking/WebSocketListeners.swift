import Foundation
import NitroModulesAppleSwift

/// All registry state and emissions belong to the socket's serial queue.
final class WebSocketListeners<Value> {
  private let queue: DispatchQueue
  private var listeners: [UUID: any Callback<(Value), Void>] = [:]
  private var replay: Value?
  private var isFinished = false

  init(queue: DispatchQueue) {
    self.queue = queue
  }

  func add(
    _ listener: any Callback<(Value), Void>,
    onAdded: @escaping () -> Void = {}
  ) -> ListenerSubscription {
    let id = UUID()
    queue.async {
      if let value = self.replay {
        listener.callAndForget(value)
      }
      if !self.isFinished {
        self.listeners[id] = listener
        onAdded()
      }
    }
    // TODO: Add Callback<...> convenience init
    return ListenerSubscription(remove: Callback_void({ [weak self] in
      guard let self else { return }
      self.queue.async { self.listeners.removeValue(forKey: id) }
    }))
  }

  func emit(_ value: Value) {
    for listener in listeners.values {
      listener.callAndForget(value)
    }
  }

  func finish(replaying value: Value? = nil) {
    if let value {
      emit(value)
    }
    replay = value
    isFinished = true
    listeners.removeAll()
  }
}
