import Foundation
import NitroModules
import UIKit

// Nitro calls these synchronous methods on the runtime's main thread.
final class HybridDevInspector: HybridDevInspectorSpec {
  static func getDevice() throws -> DevDevice {
    let (id, name, systemVersion) = MainActor.assumeIsolated { () -> (String, String, String) in
      let device = UIDevice.current
      #if targetEnvironment(simulator)
      let name = "\(device.name) (Simulator)"
      #else
      let name = device.name
      #endif
      // The vendor ID is nil only briefly after a restart, before the device is unlocked.
      let id = device.identifierForVendor?.uuidString ?? "\(device.model)-\(device.systemVersion)"
      return (id, name, device.systemVersion)
    }
    return DevDevice(id: id, name: name, systemVersion: systemVersion)
  }

  static func describeViews() throws -> String {
    try MainActor.assumeIsolated {
      let data = try JSONSerialization.data(withJSONObject: ViewTreeSnapshot.windows())
      return String(decoding: data, as: UTF8.self)
    }
  }
}

/** Describes UIKit windows and their views for DevTools' Native Views panel. */
@MainActor
private enum ViewTreeSnapshot {
  static func windows() -> [String: Any] {
    let windows = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap(\.windows)
    return [
      "platform": "ios",
      "unit": "pt",
      "scale": windows.first?.traitCollection.displayScale ?? 1,
      "windows": windows.map { window in
        ["key": window.isKeyWindow, "root": describe(window, in: window)] as [String: Any]
      },
    ]
  }

  private static func describe(_ view: UIView, in window: UIWindow) -> [String: Any] {
    let frame = view === window ? window.bounds : view.convert(view.bounds, to: window)
    var props: [String: Any] = [:]
    if let color = view.backgroundColor { props["backgroundColor"] = hex(color) }
    let layer = view.layer
    if layer.cornerRadius > 0 { props["cornerRadius"] = layer.cornerRadius }
    if layer.borderWidth > 0 {
      props["borderWidth"] = layer.borderWidth
      if let border = layer.borderColor { props["borderColor"] = hex(UIColor(cgColor: border)) }
    }
    if view.clipsToBounds { props["clipsToBounds"] = true }
    if layer.shadowOpacity > 0 { props["shadowOpacity"] = layer.shadowOpacity }
    if !view.isUserInteractionEnabled { props["userInteractionEnabled"] = false }
    if let identifier = view.accessibilityIdentifier, !identifier.isEmpty { props["accessibilityIdentifier"] = identifier }

    if let label = view as? UILabel {
      props["text"] = label.text ?? ""
      props["font"] = "\(label.font.fontName) \(label.font.pointSize)"
      props["textColor"] = hex(label.textColor)
      props["numberOfLines"] = label.numberOfLines
    } else if let field = view as? UITextField {
      props["text"] = field.text ?? ""
      if let placeholder = field.placeholder { props["placeholder"] = placeholder }
    } else if let textView = view as? UITextView {
      props["text"] = textView.text ?? ""
    } else if let imageView = view as? UIImageView, let size = imageView.image?.size {
      props["imageSize"] = [size.width, size.height]
    }
    if let scrollView = view as? UIScrollView {
      props["contentSize"] = [scrollView.contentSize.width, scrollView.contentSize.height]
      props["contentOffset"] = [scrollView.contentOffset.x, scrollView.contentOffset.y]
    }

    var node: [String: Any] = [
      "type": NSStringFromClass(type(of: view)),
      "baseType": uikitBase(of: view),
      "frame": [frame.origin.x, frame.origin.y, frame.width, frame.height],
      "hidden": view.isHidden,
      "alpha": view.alpha,
    ]
    if !props.isEmpty { node["props"] = props }
    if !view.subviews.isEmpty { node["children"] = view.subviews.map { describe($0, in: window) } }
    return node
  }

  // The nearest public UIKit class, so custom views show what they build on (LabelView → UILabel).
  private static func uikitBase(of view: UIView) -> String {
    let uikit = Bundle(for: UIView.self)
    var current: AnyClass? = type(of: view)
    while let candidate = current {
      let name = NSStringFromClass(candidate)
      if Bundle(for: candidate) == uikit, !name.hasPrefix("_") { return name }
      current = class_getSuperclass(candidate)
    }
    return "UIView"
  }

  private static func hex(_ color: UIColor) -> String {
    var red: CGFloat = 0
    var green: CGFloat = 0
    var blue: CGFloat = 0
    var alpha: CGFloat = 0
    guard color.getRed(&red, green: &green, blue: &blue, alpha: &alpha) else { return color.description }
    let channels = [red, green, blue, alpha].map { Int((min(max($0, 0), 1) * 255).rounded()) }
    return "#" + channels.map { String(format: "%02x", $0) }.joined()
  }
}
