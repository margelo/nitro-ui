internal import NitroModules
internal import UIKit

final class ListVisibilityObserver {
  private struct Visit {
    let start: TimeInterval
    var revision: UInt
    var reported = false
  }

  private weak var list: NativeListCollectionView?
  let percent: Double
  let milliseconds: Double
  var callback: any Callback<[Double], Void>
  private var visits: [String: Visit] = [:]
  private var revision: UInt = 0
  private var deadline: TimeInterval?
  private var timer: Timer?

  init(list: NativeListCollectionView, percent: Double, milliseconds: Double, callback: any Callback<[Double], Void>) {
    self.list = list
    self.percent = percent
    self.milliseconds = milliseconds
    self.callback = callback
  }

  func layoutChanged() {
    scan(delivery: false)
  }

  private func scan(delivery: Bool) {
    guard let list, let window = list.window, !list.isHidden else {
      reset()
      return
    }
    let windowRect = list.convert(window.bounds, from: window)
    let viewport = list.bounds.intersection(windowRect)
    let horizontal = list.isHorizontal
    let now = ProcessInfo.processInfo.systemUptime
    var next: TimeInterval?
    var ready: [Double] = []
    revision &+= 1
    for case let cell as NativeListCell in list.visibleCells {
      guard let id = cell.itemId, let cellId = cell.cellId else { continue }
      let intersection = cell.frame.intersection(viewport)
      let visible = horizontal ? intersection.width : intersection.height
      let length = horizontal ? cell.bounds.width : cell.bounds.height
      guard !intersection.isNull, visible > 0, visible * 100 >= length * percent else { continue }
      var visit = visits[id] ?? Visit(start: now, revision: revision)
      visit.revision = revision
      if !visit.reported {
        let due = visit.start + milliseconds / 1000
        if delivery && due <= now {
          visit.reported = true
          ready.append(cellId)
        } else if next.map({ due < $0 }) ?? true {
          next = due
        }
      }
      visits[id] = visit
    }
    for (id, visit) in visits where visit.revision != revision {
      visits.removeValue(forKey: id)
    }
    schedule(next, now: now)
    if !ready.isEmpty {
      do {
        try callback.callSync(ready)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }

  private func schedule(_ next: TimeInterval?, now: TimeInterval) {
    guard next != deadline else { return }
    timer?.invalidate()
    timer = nil
    deadline = next
    guard let next else { return }
    let delay = max(0, next - now)
    let pending = Timer(timeInterval: delay, repeats: false) { [weak self] _ in
      guard let self else { return }
      self.deadline = nil
      self.timer = nil
      self.scan(delivery: true)
    }
    timer = pending
    RunLoop.main.add(pending, forMode: .common)
  }

  func reset() {
    timer?.invalidate()
    timer = nil
    deadline = nil
    visits.removeAll(keepingCapacity: true)
  }
}
