internal import Foundation
internal import NitroModules
internal import UIKit

final class HybridAlert: HybridAlertSpec {
  static func show(title: String, message: String?, buttons: [AlertButton], options: AlertOptions?) throws -> any Promise<Double?> {
    guard let presenter = topViewController() else {
      throw RuntimeError("Alerts need a window in the foreground.")
    }
    let controller = UIAlertController(title: title, message: message, preferredStyle: .alert)
    let promise: any Promise<Double?> = .pending()
    var hasCancel = false
    for (index, button) in buttons.enumerated() {
      let style = UIAlertAction.Style(button.style ?? .default)
      if style == .cancel {
        // UIKit raises an exception for a second cancel action.
        guard !hasCancel else { throw RuntimeError("An alert can have only one cancel button.") }
        hasCancel = true
      }
      let result = Double(index)
      controller.addAction(UIAlertAction(title: button.text, style: style) { _ in
        promise.resolve(result: result)
      })
    }
    presenter.present(controller, animated: true)
    return promise
  }

  private static func topViewController() -> UIViewController? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let scene = scenes.first { $0.activationState == .foregroundActive && $0.keyWindow != nil }
      ?? scenes.first { $0.activationState == .foregroundInactive && $0.keyWindow != nil }
    var controller = scene?.keyWindow?.rootViewController
    while let presented = controller?.presentedViewController, !presented.isBeingDismissed {
      controller = presented
    }
    return controller
  }
}

private extension UIAlertAction.Style {
  init(_ style: AlertButtonStyle) {
    switch style {
    case .default: self = .default
    case .cancel: self = .cancel
    case .destructive: self = .destructive
    }
  }
}
