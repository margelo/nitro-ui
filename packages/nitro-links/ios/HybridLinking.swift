internal import Foundation
internal import NitroModules
internal import UIKit

final class HybridLinking: HybridLinkingSpec {
  static func openURL(url: String) throws -> any Promise<Void> {
    guard let target = URL(string: url) else {
      throw RuntimeError("\(url) is not a valid URL.")
    }
    let promise: any Promise<Void> = .pending()
    UIApplication.shared.open(target) { opened in
      if opened {
        promise.resolve()
      } else {
        promise.reject(error: RuntimeError("No app could open \(url)."))
      }
    }
    return promise
  }

  // The runtime's scene delegate posts URLs that open the app. See `IncomingURLs` in NitroUIRuntime.
  private static let openURL = Notification.Name("NitroUIOpenURL")
  private static let replay = Notification.Name("NitroUIReplayURLs")
  private static let acknowledge = Notification.Name("NitroUIAcknowledgeURL")
  nonisolated(unsafe) private static var observer: (any NSObjectProtocol)?

  static func setOnURL(onURL: (any Callback<(String), Void>)?) throws {
    if let observer {
      NotificationCenter.default.removeObserver(observer)
      self.observer = nil
    }
    guard let onURL else { return }
    observer = NotificationCenter.default.addObserver(forName: openURL, object: nil, queue: .main) { notification in
      guard let url = notification.userInfo?["url"] as? String else { return }
      NotificationCenter.default.post(name: acknowledge, object: nil, userInfo: ["url": url])
      onURL.callAndForget(url)
    }
    // Asks the runtime to post any undelivered URL once, now that someone listens.
    NotificationCenter.default.post(name: replay, object: nil)
  }
}
