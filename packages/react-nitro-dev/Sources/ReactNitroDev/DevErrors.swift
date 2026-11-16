@MainActor
public enum DevErrors {
  #if DEBUG
  static var onReload: (() -> Void)?
  #endif

  public static func show(_ message: String, title: String = "Error") {
    #if DEBUG
    // A report during loading would otherwise wait behind the loading view.
    ReloadAnimation.shared.hide()
    ErrorSheet.shared.show(message, title: title)
    #endif
  }

  static func showLoadError(_ message: String, title: String) {
    #if DEBUG
    ReloadAnimation.shared.hide()
    ErrorSheet.shared.showLoadError(message, title: title)
    #endif
  }

  static func showBuildError(_ message: String, title: String) {
    #if DEBUG
    ReloadAnimation.shared.hide()
    ErrorSheet.shared.showBuildError(message, title: title)
    #endif
  }

  static func hideBuildError() {
    #if DEBUG
    ErrorSheet.shared.hideBuildError()
    #endif
  }

  public static func hide() {
    #if DEBUG
    ErrorSheet.shared.hide()
    #endif
  }
}
