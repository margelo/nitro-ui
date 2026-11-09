internal import Foundation
internal import NitroModules
internal import ReactNitroRenderer

// UIKit and the JS runtime access this registry on the main thread.
final class MarkdownHeightListeners {
  private var listeners: [UUID: (Double) -> Void] = [:]
  private var height = 0.0

  func add(_ listener: @escaping (Double) -> Void) -> ListenerSubscription {
    let id = UUID()
    listeners[id] = listener
    listener(height)
    return ListenerSubscription(remove: .native { [weak self] in
      self?.listeners.removeValue(forKey: id)
    })
  }

  func emit(_ height: Double) {
    guard self.height != height else { return }
    self.height = height
    let currentListeners = Array(listeners.values)
    for listener in currentListeners {
      listener(height)
    }
  }
}
