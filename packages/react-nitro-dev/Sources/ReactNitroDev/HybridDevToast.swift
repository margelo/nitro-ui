import NitroModulesAppleSwift

// Nitro calls these synchronous methods on the runtime's main thread.
final class HybridDevToast: @preconcurrency HybridDevToastSpec {
  @MainActor func show(message: String, symbol: String, onPress: (any Callback<(), Void>)?) throws {
    #if DEBUG
    Toast.shared.show(message, symbol: symbol, onPress: onPress.map { callback in { callback.callSync() } })
    #endif
  }

  @MainActor func hide() throws {
    #if DEBUG
    Toast.shared.hide()
    #endif
  }
}
