import NitroModulesAppleSwift

// Nitro calls these synchronous methods on the runtime's main thread.
final class HybridDevBundles: @preconcurrency HybridDevBundlesSpec {
  @MainActor func getServerURL() throws -> String {
    #if DEBUG
    guard let url = DevSession.shared.session?.serverURL else { throw RuntimeError("No Debug server is selected.") }
    return url
    #else
    throw RuntimeError("Debug bundles are unavailable in Release.")
    #endif
  }

  @MainActor func isSavedBundle() throws -> Bool {
    #if DEBUG
    return DevSession.shared.session?.fromCache ?? false
    #else
    return false
    #endif
  }

  @MainActor func hasAppBundle() throws -> Bool {
    #if DEBUG
    return DevSession.shared.session?.appLoaded ?? false
    #else
    return false
    #endif
  }

  @MainActor func showLauncher(onOpen: any Callback<(String, Bool), Void>, onClose: (any Callback<(), Void>)?) throws {
    #if DEBUG
    Launcher.shared.show(
      onOpen: { onOpen.callSync($0, $1) },
      onClose: onClose.map { callback in { callback.callSync() } }
    )
    #endif
  }

  @MainActor func openAfterRestart(serverURL: String, useSavedBundle: Bool) throws {
    #if DEBUG
    DevSession.shared.pendingServer = (serverURL, useSavedBundle)
    #endif
  }

  @MainActor func hideLauncher() throws {
    #if DEBUG
    Launcher.shared.hide()
    #endif
  }
}
