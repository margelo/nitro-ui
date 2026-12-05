internal import Foundation
internal import NitroModules
internal import UIKit
internal import NitroLayout

/// Hosts a `UISwitch` at its natural size, at the leading edge of the laid-out frame and vertically centered.
final class HybridSwitch: HybridSwitchSpec {
  typealias AllowedChildrenType = Never

  let view = UIView()
  let layoutNode: LayoutNode
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []

  private let control: UISwitch
  private var listeners: [UUID: any Callback<Bool, Void>] = [:]

  override init() throws {
    let control = UISwitch()
    self.control = control
    layoutNode = LayoutNode(measure: { width, widthMode, height, heightMode in
      let size = control.sizeThatFits(.zero)
      var measuredWidth = Float(size.width)
      var measuredHeight = Float(size.height)
      // The switch cannot shrink, so an at-most limit keeps its natural size.
      if widthMode == NLMeasureExactly {
        measuredWidth = width
      }
      if heightMode == NLMeasureExactly {
        measuredHeight = height
      }
      return NLSize(width: measuredWidth, height: measuredHeight)
    })
    try super.init()
    view.addSubview(control)
    control.addAction(UIAction { [weak self] _ in self?.emitValueChange() }, for: .valueChanged)
  }

  var value: Bool {
    get { control.isOn }
    set {
      guard control.isOn != newValue else { return }
      control.setOn(newValue, animated: view.window != nil)
    }
  }

  var isEnabled: Bool {
    get { control.isEnabled }
    set { control.isEnabled = newValue }
  }

  func setOnTintColor(color: Double?) throws {
    control.onTintColor = try Self.color(color)
  }

  func setThumbColor(color: Double?) throws {
    control.thumbTintColor = try Self.color(color)
  }

  func setFrame(frame: Frame) throws {
    view.bounds.size = CGSize(width: frame.width, height: frame.height)
    view.center = CGPoint(x: frame.x + frame.width / 2, y: frame.y + frame.height / 2)
    let size = control.bounds.size
    let isRightToLeft = view.effectiveUserInterfaceLayoutDirection == .rightToLeft
    let x = isRightToLeft ? view.bounds.width - size.width : 0
    control.frame.origin = CGPoint(x: x, y: (view.bounds.height - size.height) / 2)
  }

  func addOnValueChangeListener(listener: any Callback<Bool, Void>) throws -> ListenerSubscription {
    let id = UUID()
    listeners[id] = listener
    let remove: any Callback<(), Void> = .native { [weak self] in
      self?.listeners.removeValue(forKey: id)
    }
    return ListenerSubscription(remove: remove)
  }

  private func emitValueChange() {
    let value = control.isOn
    let currentListeners = Array(listeners.values)
    for listener in currentListeners {
      do {
        try listener.callSync(value)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }

  private static func color(_ color: Double?) throws -> UIColor? {
    guard let color else { return nil }
    guard let rgba = UInt32(exactly: color) else {
      throw RuntimeError("Invalid switch color \(color): expected an integer between 0 and 0xffffffff in 0xRRGGBBAA format.")
    }
    return UIColor(rgba: rgba)
  }
}
