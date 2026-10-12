internal import Foundation
internal import NitroModulesAppleSwift

final class HybridTimers: HybridTimersSpec {
  private let queue = DispatchQueue(label: "com.margelo.nitro.timers")
  // Nitro methods and timer events can arrive on different threads.
  private let lock = NSLock()
  private var timers: [Double: DispatchSourceTimer] = [:]
  private var nextId: Double = 1

  func setTimeout(callback: any Callback<(), Void>, ms: Double) throws -> Double {
    return scheduleTimer(ms: ms, repeats: false, callback: callback)
  }

  func setInterval(callback: any Callback<(), Void>, ms: Double) throws -> Double {
    return scheduleTimer(ms: ms, repeats: true, callback: callback)
  }

  private func scheduleTimer(ms: Double, repeats: Bool, callback: any Callback<(), Void>) -> Double {
    let normalizedMs = ms.isFinite && ms > 0 && ms <= Double(Int32.max) ? ms : 0
    let delay = (repeats ? max(normalizedMs, 1) : normalizedMs) / 1_000
    let timer = DispatchSource.makeTimerSource(queue: queue)

    lock.lock()
    defer { lock.unlock() }

    let id = nextId
    nextId += 1
    timer.setEventHandler { [weak self] in
      guard let timer = self?.getTimer(id: id, remove: !repeats) else { return }
      if !repeats {
        timer.cancel()
      }
      // Nitro dispatches this callback back to its JavaScript runtime.
      callback.callAndForget()
    }
    if repeats {
      timer.schedule(deadline: .now() + delay, repeating: delay)
    } else {
      timer.schedule(deadline: .now() + delay)
    }
    timers[id] = timer
    timer.activate()
    return id
  }

  func clearTimeout(id: Double) throws {
    getTimer(id: id, remove: true)?.cancel()
  }

  func clearInterval(id: Double) throws {
    try clearTimeout(id: id)
  }

  private func getTimer(id: Double, remove: Bool) -> DispatchSourceTimer? {
    lock.lock()
    defer { lock.unlock() }
    return remove ? timers.removeValue(forKey: id) : timers[id]
  }

  func dispose() {
    lock.lock()
    let pendingTimers = timers
    timers.removeAll()
    lock.unlock()

    for timer in pendingTimers.values {
      timer.cancel()
    }
  }

  deinit {
    dispose()
  }
}
