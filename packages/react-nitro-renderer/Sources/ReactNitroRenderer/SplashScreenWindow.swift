internal import NitroModules
internal import UIKit

final class SplashScreenWindow: UIWindow {
  private var splashScreen: (resourceName: String, controller: UIViewController)?

  func showSplashScreen(resourceName: String) throws {
    guard splashScreen?.resourceName != resourceName else { return }
    let controller = try UIStoryboard.splashScreen(named: resourceName)
    guard let view = controller.view else {
      throw RuntimeError("Splash screen storyboard '\(resourceName)' requires an initial view.")
    }
    view.frame = bounds
    view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.accessibilityViewIsModal = true
    view.layer.zPosition = .greatestFiniteMagnitude
    splashScreen?.controller.view.removeFromSuperview()
    addSubview(view)
    splashScreen = (resourceName, controller)
  }

  func hideSplashScreen() {
    guard let screen = splashScreen else { return }
    layoutIfNeeded()
    screen.controller.view.removeFromSuperview()
    splashScreen = nil
  }
}
