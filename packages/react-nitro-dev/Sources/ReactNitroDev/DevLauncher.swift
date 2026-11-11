#if DEBUG
import Foundation
import ReactNitroDevAppleCxx
import UIKit

/// Lets an app select a Debug server before it starts JavaScript.
@MainActor
public enum DevLauncher {
  public static func bind(to scene: UIWindowScene) {
    DevTools.scene = scene
  }

  public static func unbind(from scene: UIWindowScene) {
    if DevTools.scene === scene { DevTools.scene = nil }
  }

  public static func registerHybridObjects() {
    margelo.nitro.dev.registerHybridObjectConstructors()
  }

  public static func show(onOpen: @escaping (String, Bool) -> Void) {
    Launcher.shared.show(onOpen: onOpen, onClose: nil)
  }

  public static func hide() {
    Launcher.shared.hide()
  }

  public static func prepareSession(serverURL: String, fromCache: Bool) {
    DevSession.shared.session = (serverURL: serverURL, fromCache: fromCache, appLoaded: false)
  }

  public static func markAppLoaded() {
    Launcher.shared.markAppLoaded()
  }
}
#endif
