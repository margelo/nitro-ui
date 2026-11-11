import Foundation
import NitroModules

// JSRuntime runs JavaScript on the main thread, so Nitro calls these synchronous methods there.
final class HybridDevErrors: HybridDevErrorsSpec {
  static func setOnReload(onReload: (any Callback<(), Void>)?) throws {
    MainActor.assumeIsolated {
      #if DEBUG
      DevErrors.onReload = onReload.map { callback in { callback.callAndForget(()) } }
      if onReload != nil { ReloadShortcut.shared.install() }
      #endif
    }
  }

  static func configure(serverURL: String) throws {
    try MainActor.assumeIsolated {
      #if DEBUG
      guard let url = URL(string: serverURL), url.scheme == "http" || url.scheme == "https", url.host != nil else {
        throw URLError(.badURL)
      }
      ErrorSheet.shared.serverURL = url
      #endif
    }
  }

  static func show(message: String, title: String) throws {
    MainActor.assumeIsolated {
      DevErrors.show(message, title: title)
    }
  }

  static func hide() throws {
    MainActor.assumeIsolated {
      DevErrors.hide()
    }
  }

  static func showBuildError(title: String, message: String) throws {
    MainActor.assumeIsolated {
      DevErrors.showBuildError(message, title: title)
    }
  }

  static func hideBuildError() throws {
    MainActor.assumeIsolated {
      DevErrors.hideBuildError()
    }
  }
}
