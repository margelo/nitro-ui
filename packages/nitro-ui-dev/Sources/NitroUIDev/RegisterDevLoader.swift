import NitroUIRuntime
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

/// Makes NitroUIAppDelegate load JavaScript from a dev server. Does nothing in Release builds.
@MainActor
public func registerDevLoader() {
  #if DEBUG
  NitroUIAppDelegate.devLoader = DevSession.shared
  #endif
}
