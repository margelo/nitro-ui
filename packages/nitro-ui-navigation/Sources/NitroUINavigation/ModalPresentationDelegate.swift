internal import UIKit

final class ModalPresentationDelegate: NSObject, UIAdaptivePresentationControllerDelegate {
  var onDidDismiss: ((UIViewController) -> Void)?
  var onDidAttemptToDismiss: ((UIViewController) -> Void)?

  // UIKit only calls this when the user swipes the sheet down, not when our code closes it.
  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    onDidDismiss?(presentationController.presentedViewController)
  }

  // UIKit calls this instead when the sheet's controller sets `isModalInPresentation`.
  func presentationControllerDidAttemptToDismiss(_ presentationController: UIPresentationController) {
    onDidAttemptToDismiss?(presentationController.presentedViewController)
  }
}
