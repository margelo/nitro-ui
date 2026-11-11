final class HybridDevLoadingView: @preconcurrency HybridDevLoadingViewSpec {
  @MainActor func showReload() throws {
    #if DEBUG
    ReloadAnimation.shared.show(mode: .reload)
    #endif
  }

  @MainActor func showRefresh() throws {
    #if DEBUG
    ReloadAnimation.shared.show(mode: .refresh)
    #endif
  }

  @MainActor func hide() throws {
    #if DEBUG
    ReloadAnimation.shared.hide()
    #endif
  }
}
