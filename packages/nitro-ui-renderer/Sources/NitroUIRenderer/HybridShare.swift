internal import Foundation
internal import NitroModules
internal import UIKit

final class HybridShare: HybridShareSpec {
  private static var isSharing = false

  static func share(content: ShareContent) throws -> any Promise<ShareResult> {
    guard !isSharing else {
      throw RuntimeError("A share sheet is already showing.")
    }
    guard let presenter = topViewController() else {
      throw RuntimeError("Sharing needs a window in the foreground.")
    }
    var items: [ShareItem] = []
    if let message = content.message {
      items.append(ShareItem(item: message, subject: content.subject))
    }
    if let url = content.url {
      guard let link = URL(string: url) else {
        throw RuntimeError("\(url) is not a valid URL.")
      }
      items.append(ShareItem(item: link, subject: content.subject))
    }

    let controller = UIActivityViewController(activityItems: items, applicationActivities: nil)
    let promise: any Promise<ShareResult> = .pending()
    controller.completionWithItemsHandler = { [weak controller] activityType, completed, _, error in
      // Cancelling an app's own share screen returns to the share sheet, which stays open. Wait for it to close.
      if !completed, error == nil, let controller, controller.presentingViewController != nil, !controller.isBeingDismissed {
        return
      }
      isSharing = false
      if let error {
        promise.reject(error: error)
      } else {
        promise.resolve(result: ShareResult(completed: completed, activityType: activityType?.rawValue))
      }
    }
    if let popover = controller.popoverPresentationController {
      // iPad shows the share sheet in a popover, which needs an anchor. Without a source view, center it.
      let view: UIView = presenter.view
      popover.sourceView = view
      popover.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 0, height: 0)
      popover.permittedArrowDirections = []
    }
    isSharing = true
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

/// Gives apps such as Mail a subject for the shared item.
private final class ShareItem: NSObject, UIActivityItemSource {
  private let item: Any
  private let subject: String?

  init(item: Any, subject: String?) {
    self.item = item
    self.subject = subject
  }

  func activityViewControllerPlaceholderItem(_ activityViewController: UIActivityViewController) -> Any {
    return item
  }

  func activityViewController(_ activityViewController: UIActivityViewController, itemForActivityType activityType: UIActivity.ActivityType?) -> Any? {
    return item
  }

  func activityViewController(_ activityViewController: UIActivityViewController, subjectForActivityType activityType: UIActivity.ActivityType?) -> String {
    return subject ?? ""
  }
}
