import ReactNitroApp
import ReactNitroRenderer
import ReactNitroRuntime
import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate, RuntimeReloadableAppDelegate {
  private var runtime = JSRuntime()

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    runJavaScript()
    return true
  }

  func application(
    _ application: UIApplication,
    configurationForConnecting connectingSceneSession: UISceneSession,
    options: UIScene.ConnectionOptions
  ) -> UISceneConfiguration {
    return UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
  }

  func applicationDidReceiveMemoryWarning(_ application: UIApplication) {
    runtime.handleMemoryPressure()
  }

  func reloadRuntime() {
    DispatchQueue.main.async {
      self.runtime = JSRuntime()
      self.runJavaScript()
      for scene in UIApplication.shared.connectedScenes {
        guard let delegate = scene.delegate as? SceneDelegate else { continue }
        delegate.mountRoot(in: scene)
      }
    }
  }

  private func runJavaScript() {
    reactNitroRegisterAppModules()
    #if DEBUG
    let file = "main.js"
    #else
    let file = "main.hbc"
    #endif
    let url = Bundle.main.bundleURL.appendingPathComponent(file)
    do {
      _ = try runtime.runJavaScript(fromFileURL: url, sourceURL: url)
    } catch {
      fatalError("Could not start React Nitro: \(error)")
    }
  }
}
