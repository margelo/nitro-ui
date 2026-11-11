import NitroModulesAppleSwift

// Nitro calls these synchronous methods on the runtime's main thread.
final class HybridDevMenu: @preconcurrency HybridDevMenuSpec {
  @MainActor func setOnSwitchServer(onSwitchServer: (any Callback<(), Void>)?) throws {
    #if DEBUG
    DevMenu.shared.onSwitchServer = onSwitchServer.map { callback in { callback.callSync() } }
    if onSwitchServer != nil {
      DevShortcuts.shared.install()
    } else {
      DevMenu.shared.hide()
    }
    #endif
  }

  @MainActor func setConnected(isConnected: Bool) throws {
    #if DEBUG
    DevMenu.shared.isConnected = isConnected
    #endif
  }

  @MainActor func toggle() throws {
    #if DEBUG
    DevMenu.shared.toggle()
    #endif
  }

  @MainActor func hide() throws {
    #if DEBUG
    DevMenu.shared.hide()
    #endif
  }
}
