import ReactNitroRuntime
import UIKit

#if DEBUG
extension DevSession: DevLoader {
  public func bind(to scene: UIWindowScene) {
    DevLauncher.bind(to: scene)
  }

  public func unbind(from scene: UIWindowScene) {
    DevLauncher.unbind(from: scene)
  }
}
#endif

/// Makes ReactNitroAppDelegate load JavaScript from a dev server. Does nothing in Release builds.
@MainActor
public func registerDevLoader() {
  #if DEBUG
  ReactNitroAppDelegate.devLoader = DevSession.shared
  #endif
}
