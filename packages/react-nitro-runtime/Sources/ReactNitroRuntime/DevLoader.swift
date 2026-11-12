public import UIKit

/// Loads the app's JavaScript from a dev server instead of its bundle. react-nitro-dev sets one in Debug builds.
@MainActor
public protocol DevLoader: AnyObject {
  /// Shows the launcher, and calls `onAppLoaded` each time the app's JavaScript has run.
  func showLauncher(onAppLoaded: @escaping () -> Void)
  func handleMemoryPressure()
  func bind(to scene: UIWindowScene)
  func unbind(from scene: UIWindowScene)
}
