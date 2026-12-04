internal import Foundation
internal import NitroModules
internal import UIKit

// The marker follows the system guide in the controller's local coordinate space.
// Its presentation layer tracks the docked keyboard while UIKit animates its model position.
final class KeyboardInsets: NSObject {
  private weak var root: UIView?
  private let marker = UIView()
  private var listeners: [UUID: (Double) -> Void] = [:]
  private var displayLink: CADisplayLink?
  private var lastInset = 0.0
  private lazy var frameTarget = FrameTarget(observer: self)

  private final class FrameTarget: NSObject {
    private weak var observer: KeyboardInsets?

    init(observer: KeyboardInsets) {
      self.observer = observer
    }

    @objc func tick(_ link: CADisplayLink) {
      guard let observer else {
        link.invalidate()
        return
      }
      observer.emit()
    }
  }

  init(root: UIView) {
    self.root = root
    super.init()
  }

  var inset: Double {
    guard let root, root.window != nil else { return 0 }
    let top: CGFloat
    if displayLink != nil, let layer = marker.layer.presentation() {
      top = layer.position.y
    } else {
      let frame = root.keyboardLayoutGuide.layoutFrame
      guard frame.width > 0 else { return 0 }
      top = frame.minY
    }
    let bottom = root.bounds.maxY - root.safeAreaInsets.bottom
    return max(0, bottom - top)
  }

  func add(_ listener: @escaping (Double) -> Void) -> ListenerSubscription {
    if listeners.isEmpty, let root {
      marker.isUserInteractionEnabled = false
      marker.isAccessibilityElement = false
      marker.translatesAutoresizingMaskIntoConstraints = false
      root.addSubview(marker)
      NSLayoutConstraint.activate([
        marker.leadingAnchor.constraint(equalTo: root.leadingAnchor),
        marker.topAnchor.constraint(equalTo: root.keyboardLayoutGuide.topAnchor),
        marker.widthAnchor.constraint(equalToConstant: 0),
        marker.heightAnchor.constraint(equalToConstant: 0),
      ])
      root.layoutIfNeeded()
      let notifications = NotificationCenter.default
      notifications.addObserver(self, selector: #selector(startTracking), name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
      notifications.addObserver(self, selector: #selector(endTracking), name: UIResponder.keyboardDidChangeFrameNotification, object: nil)
      lastInset = inset
    }
    let id = UUID()
    listeners[id] = listener
    return ListenerSubscription(remove: .native { [weak self] in
      self?.remove(id)
    })
  }

  private func remove(_ id: UUID) {
    listeners.removeValue(forKey: id)
    if listeners.isEmpty {
      NotificationCenter.default.removeObserver(self)
      displayLink?.invalidate()
      displayLink = nil
      marker.removeFromSuperview()
    }
  }

  @objc private func startTracking() {
    guard displayLink == nil, root?.window != nil else { return }
    let link = CADisplayLink(target: frameTarget, selector: #selector(FrameTarget.tick(_:)))
    link.add(to: .main, forMode: .common)
    displayLink = link
  }

  @objc private func endTracking() {
    displayLink?.invalidate()
    displayLink = nil
    emit()
  }

  @objc func emit() {
    guard !listeners.isEmpty else { return }
    let next = inset
    guard next != lastInset else { return }
    lastInset = next
    let current = Array(listeners.values)
    for listener in current { listener(next) }
  }
}
