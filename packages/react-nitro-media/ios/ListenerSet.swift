internal import Foundation
internal import NitroModules
internal import ReactNitroRenderer

/// Listeners registered from JavaScript. Used only on the main thread.
final class ListenerSet<Value> {
  private var listeners: [UUID: (Value) -> Void] = [:]
  /// Runs when the first listener is added or the last one is removed.
  var onActiveChange: ((Bool) -> Void)?

  var isEmpty: Bool { listeners.isEmpty }

  func add(_ listener: any Callback<Value, Void>) -> ListenerSubscription {
    let id = UUID()
    let wasEmpty = listeners.isEmpty
    listeners[id] = { value in
      do {
        try listener.callSync(value)
      } catch {
        UIErrorHandler.report(error)
      }
    }
    if wasEmpty {
      onActiveChange?(true)
    }
    return ListenerSubscription(remove: .native { [weak self] in
      self?.remove(id)
    })
  }

  func emit(_ value: Value) {
    let current = Array(listeners.values)
    for listener in current {
      listener(value)
    }
  }

  func removeAll() {
    let wasEmpty = listeners.isEmpty
    listeners.removeAll()
    if !wasEmpty {
      onActiveChange?(false)
    }
  }

  private func remove(_ id: UUID) {
    guard listeners.removeValue(forKey: id) != nil else { return }
    if listeners.isEmpty {
      onActiveChange?(false)
    }
  }
}

extension ListenerSet where Value == Void {
  func emit() {
    emit(())
  }
}

/// Runs `body` on the main thread, synchronously when already there.
func onMain(_ body: @escaping () -> Void) {
  if Thread.isMainThread {
    body()
  } else {
    DispatchQueue.main.async(execute: body)
  }
}
