#if DEBUG
import ReactNitroRuntime
import UIKit

extension DevSession: DevLoader {
  public func bind(to scene: UIWindowScene) {
    DevLauncher.bind(to: scene)
  }

  public func unbind(from scene: UIWindowScene) {
    DevLauncher.unbind(from: scene)
  }
}

/// Called by `RegisterDevLoader.m` when the app loads, before `main` runs.
@c(reactNitroRegisterDevLoader)
func registerDevLoader() {
  MainActor.assumeIsolated {
    ReactNitroAppDelegate.devLoader = DevSession.shared
  }
}
#endif
