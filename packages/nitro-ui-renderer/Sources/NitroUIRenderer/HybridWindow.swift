internal import NitroModules
internal import UIKit

final class HybridWindow: HybridWindowSpec {
  let window: UIWindow
  var screen: any HybridScreenSpec {
    return HybridScreen(screen: window.screen)
  }

  var size: Size {
    let bounds = window.bounds.size
    return Size(width: Double(bounds.width), height: Double(bounds.height))
  }
  
  init(window: UIWindow) {
    self.window = window
    // The generated base initializer is empty. Wrapping this UIKit object cannot fail.
    try! super.init()
    // Observe keyboard visibility before the window's content can receive focus.
    _ = KeyboardDismissal.shared
  }
  
  convenience init(scene: any HybridWindowSceneSpec, rootViewController: any HybridViewControllerSpec) throws {
    let window = SplashScreenWindow(windowScene: scene.scene)
    window.rootViewController = rootViewController.viewController
    self.init(window: window)
  }

  func addOnSizeChangedListener(listener: any Callback<Size, Void>) throws -> ListenerSubscription {
    guard let window = window as? SplashScreenWindow else {
      throw RuntimeError("Observing window size changes requires a window created by NitroUI.")
    }
    return window.addOnSizeChangedListener { size in
      do {
        try listener.callSync(size)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }
  
  func makeKeyAndVisible() throws {
    window.makeKeyAndVisible()
  }

  func showSplashScreen(resourceName: String) throws {
    guard let window = window as? SplashScreenWindow else {
      throw RuntimeError("Splash screens require a window created by NitroUI.")
    }
    try window.showSplashScreen(resourceName: resourceName)
  }

  func hideSplashScreen() throws {
    guard let window = window as? SplashScreenWindow else { return }
    window.hideSplashScreen()
  }

  func dispose() {
    let window = window as? SplashScreenWindow
    window?.hideSplashScreen()
  }
}
