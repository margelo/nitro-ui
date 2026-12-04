internal import NitroModules
internal import UIKit

extension UIStoryboard {
  static func splashScreen(named name: String) throws -> UIViewController {
    let bundle = Bundle.main
    guard bundle.path(forResource: name, ofType: "storyboardc") != nil else {
      throw RuntimeError("Splash screen storyboard '\(name)' was not found in the app bundle.")
    }
    let storyboard = UIStoryboard(name: name, bundle: bundle)
    guard let controller = storyboard.instantiateInitialViewController() else {
      throw RuntimeError("Splash screen storyboard '\(name)' requires an initial view controller.")
    }
    controller.loadViewIfNeeded()
    return controller
  }
}
