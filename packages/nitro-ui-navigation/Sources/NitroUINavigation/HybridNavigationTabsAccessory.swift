internal import Foundation
internal import NitroModules
internal import NitroUIRenderer
internal import UIKit

final class HybridNavigationTabsAccessory: HybridNavigationTabsAccessorySpec {
  typealias AllowedChildrenType = any View

  let view = TabsAccessoryView(frame: .zero)
  let layoutNode = LayoutNode()
  weak var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  private var listeners: [UUID: any Callback<(), Void>] = [:]

  override init() throws {
    try super.init()
    view.onEnvironmentChanged = { [weak self] in self?.environmentChanged() }
  }

  var isSystemSized: Bool { return true }

  var placement: TabsAccessoryPlacement {
    if #available(iOS 26, *), view.traitCollection.tabAccessoryEnvironment == .inline { return .inline }
    return .regular
  }

  // UIKit places and sizes its bottom accessory.
  func setFrame(frame: Frame) throws {}

  func addOnChangeListener(listener: any Callback<(), Void>) throws -> ListenerSubscription {
    let id = UUID()
    listeners[id] = listener
    let remove: any Callback<(), Void> = .native { [weak self] in
      self?.listeners.removeValue(forKey: id)
    }
    return ListenerSubscription(remove: remove)
  }

  private func environmentChanged() {
    let currentListeners = Array(listeners.values)
    for listener in currentListeners {
      do {
        try listener.callSync()
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }
}

/// Reports when UIKit gives it another size, or shows it beside the minimized tab bar or back above the bar.
final class TabsAccessoryView: UIView {
  var onEnvironmentChanged: (() -> Void)?
  private var reportedSize = CGSize.zero

  override init(frame: CGRect) {
    super.init(frame: frame)
    if #available(iOS 26, *) {
      registerForTraitChanges([UITraitTabAccessoryEnvironment.self]) { (view: TabsAccessoryView, _: UITraitCollection) in
        view.onEnvironmentChanged?()
      }
    }
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) {
    fatalError("init(coder:) is not supported")
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    if bounds.size == reportedSize { return }
    reportedSize = bounds.size
    onEnvironmentChanged?()
  }
}
