internal import UIKit

final class ModalPresentationDelegate: NSObject, UISheetPresentationControllerDelegate {
  var onDidDismiss: ((UIViewController) -> Void)?
  var onDidChangeSelectedDetent: ((UISheetPresentationController) -> Void)?

  // UIKit only calls this when the user swipes the sheet down, not when our code closes it.
  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    onDidDismiss?(presentationController.presentedViewController)
  }

  // UIKit only calls this when the user drags the sheet to another height, not when our code changes it.
  func sheetPresentationControllerDidChangeSelectedDetentIdentifier(_ sheetPresentationController: UISheetPresentationController) {
    onDidChangeSelectedDetent?(sheetPresentationController)
  }
}
