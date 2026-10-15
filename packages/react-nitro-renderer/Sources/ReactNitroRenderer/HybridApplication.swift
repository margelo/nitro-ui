internal import NitroModulesAppleSwift
internal import UIKit

final class HybridApplication: HybridApplicationSpec {
  static func registerRoot(onSceneCreated: any Callback<any HybridWindowSceneSpec, any HybridWindowSpec>) throws {
    try RegisterRootCallback.registerRoot(onSceneCreated: onSceneCreated)
  }
  
  static func reloadRuntime() throws {
    guard let reloadableRuntime = UIApplication.shared.delegate as? any RuntimeReloadableAppDelegate else {
      throw RuntimeError("Failed to reload Runtime - The main `AppDelegate` does not implement `RuntimeReloadableAppDelegate`!")
    }
    reloadableRuntime.reloadRuntime()
  }
}
