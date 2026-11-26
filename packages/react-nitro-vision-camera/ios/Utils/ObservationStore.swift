internal import Foundation
internal import NitroModules
internal import VisionCamera

/// Keeps listeners registered until JS removes them, even if JS drops the subscription object.
final class ObservationStore {
  private let lock = NSLock()
  private var tokens: [UUID: VisionCamera::ObservationToken] = [:]

  func add(_ token: VisionCamera::ObservationToken) -> ListenerSubscription {
    let id = UUID()
    lock.withLock { tokens[id] = token }
    return ListenerSubscription(
      remove: .native { [weak self] in
        self?.remove(id)
      })
  }

  private func remove(_ id: UUID) {
    let token = lock.withLock { tokens.removeValue(forKey: id) }
    token?.cancel()
  }
}
