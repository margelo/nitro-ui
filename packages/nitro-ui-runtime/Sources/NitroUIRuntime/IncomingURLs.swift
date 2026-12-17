public import Foundation
internal import UIKit

/// Delivers URLs that open the app, such as deep links from widgets, to modules like nitro-links
/// without them depending on the runtime. Modules talk to it through NotificationCenter:
/// they observe ``openURL``, post ``acknowledge`` when they handle a URL, and post ``replay`` once
/// after subscribing to receive any URL that arrived before a listener attached.
@MainActor
public enum IncomingURLs {
  /// Posted on the main thread with the URL string under ``urlKey``.
  public static let openURL = Notification.Name("NitroUIOpenURL")
  /// Post this after observing ``openURL`` to receive any undelivered URL once.
  public static let replay = Notification.Name("NitroUIReplayURLs")
  /// Posted by a listener when it consumes an ``openURL`` notification.
  public static let acknowledge = Notification.Name("NitroUIAcknowledgeURL")
  public static let urlKey = "url"

  private static var pendingURL: URL?
  private static var replayObserver: (any NSObjectProtocol)?
  private static var acknowledgeObserver: (any NSObjectProtocol)?

  static func receive(_ url: URL, launching: Bool) {
    startObservers()
    pendingURL = url
    NotificationCenter.default.post(name: openURL, object: nil, userInfo: [urlKey: url.absoluteString])
  }

  static func receive(_ options: UIScene.ConnectionOptions) {
    startObservers()
    if let url = options.urlContexts.first?.url ?? options.userActivities.first(where: isBrowsing)?.webpageURL {
      receive(url, launching: true)
    }
  }

  private static func isBrowsing(_ activity: NSUserActivity) -> Bool {
    return activity.activityType == NSUserActivityTypeBrowsingWeb
  }

  private static func startObservers() {
    if replayObserver == nil {
      replayObserver = NotificationCenter.default.addObserver(forName: replay, object: nil, queue: .main) { _ in
        MainActor.assumeIsolated {
          guard let url = pendingURL else { return }
          pendingURL = nil
          NotificationCenter.default.post(name: openURL, object: nil, userInfo: [urlKey: url.absoluteString])
        }
      }
    }
    if acknowledgeObserver == nil {
      acknowledgeObserver = NotificationCenter.default.addObserver(forName: acknowledge, object: nil, queue: .main) { notification in
        let url = notification.userInfo?[urlKey] as? String
        MainActor.assumeIsolated {
          guard let url else { return }
          if pendingURL?.absoluteString == url {
            pendingURL = nil
          }
        }
      }
    }
  }
}
