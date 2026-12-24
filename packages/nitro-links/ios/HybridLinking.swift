internal import Foundation
internal import NitroModules
internal import UIKit

final class HybridLinking: HybridLinkingSpec {
  static func canOpenURL(url: String) throws -> any Promise<Bool> {
    MainActor.assumeIsolated {
      guard let target = targetURL(url) else { return .rejected(with: invalidURL(url)) }
      let supported = UIApplication.shared.canOpenURL(target)
      return .resolved(with: supported)
    }
  }

  static func openSettings() throws -> any Promise<Void> {
    try openURL(url: UIApplication.openSettingsURLString)
  }

  static func openURL(url: String) throws -> any Promise<Void> {
    guard let target = targetURL(url) else { return .rejected(with: invalidURL(url)) }
    let promise: any Promise<Void> = .pending()
    UIApplication.shared.open(target) { opened in
      if opened {
        promise.resolve()
      } else {
        let error = RuntimeError("No app could open \(url).")
        promise.reject(error: error)
      }
    }
    return promise
  }

  // Invalid URLs reject the returned promise, as on Android, so a `.catch()` handler sees them.
  private static func targetURL(_ url: String) -> URL? {
    if url.isEmpty { return nil }
    return URL(string: url)
  }

  private static func invalidURL(_ url: String) -> RuntimeError {
    RuntimeError("\(url) is not a valid URL.")
  }
}
