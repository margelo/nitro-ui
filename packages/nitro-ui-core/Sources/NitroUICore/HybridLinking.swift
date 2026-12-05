public import Foundation
internal import NitroModules
public import UIKit

final class HybridLinking: HybridLinkingSpec {
  private var listeners: [UUID: any Callback<String, Void>] = [:]
  private var observer: (any NSObjectProtocol)?

  override init() throws {
    try super.init()
    observer = NotificationCenter.default.addObserver(
      forName: LinkingHost.urlReceived, object: nil, queue: nil
    ) { [weak self] notification in
      guard let url = notification.object as? String, let self else { return }
      for listener in Array(self.listeners.values) { listener.callAndForget(url) }
    }
  }

  deinit {
    if let observer { NotificationCenter.default.removeObserver(observer) }
  }

  func addOnURLReceivedListener(listener: any Callback<String, Void>) throws -> ListenerSubscription {
    let id = UUID()
    listeners[id] = listener
    return ListenerSubscription(
      remove: .native { [weak self] in
        self?.listeners.removeValue(forKey: id)
      })
  }

  static func getInitialURL() throws -> any Promise<String?> {
    MainActor.assumeIsolated { LinkingHost.getInitialURL() }
  }

  static func canOpenURL(url: String) throws -> any Promise<Bool> {
    try MainActor.assumeIsolated {
      let target = try targetURL(url)
      return .resolved(with: UIApplication.shared.canOpenURL(target))
    }
  }

  static func openSettings() throws -> any Promise<Void> {
    try openURL(url: UIApplication.openSettingsURLString)
  }

  static func openURL(url: String) throws -> any Promise<Void> {
    let target = try targetURL(url)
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

  private static func targetURL(_ url: String) throws -> URL {
    guard !url.isEmpty, let target = URL(string: url) else {
      throw RuntimeError("\(url) is not a valid URL.")
    }
    return target
  }
}

/// Forwards application and scene links before JavaScript reads or observes them.
@MainActor
public enum LinkingHost {
  fileprivate nonisolated static let urlReceived = Notification.Name("NitroUILinkingURLReceived")
  private static var initialURL: String?
  private static var initialized = false
  private static var connectedScene = false
  private static var applicationLaunchURL: URL?

  /// Captures a non-scene launch. Scene connection options can supply a later initial URL.
  public static func didFinishLaunching(options: [UIApplication.LaunchOptionsKey: Any]?) {
    let activity = options?[.userActivityDictionary] as? [String: Any]
    let userActivity = activity?["UIApplicationLaunchOptionsUserActivityKey"] as? NSUserActivity
    let url = options?[.url] as? URL ?? webURL(userActivity)
    if Bundle.main.object(forInfoDictionaryKey: "UIApplicationSceneManifest") == nil {
      applicationLaunchURL = url
    }
    if url != nil || Bundle.main.object(forInfoDictionaryKey: "UIApplicationSceneManifest") == nil {
      completeInitialURL(url)
    }
  }

  /// Captures the first scene's launch URL before its root is mounted.
  public static func connect(options: UIScene.ConnectionOptions) {
    let url =
      options.urlContexts.first?.url ?? options.userActivities.compactMap { webURL($0) }.first
    if !connectedScene {
      connectedScene = true
      completeInitialURL(url)
    } else if let url {
      open(url)
    }
  }

  /// Delivers a custom-scheme URL to current listeners. Unobserved URLs are discarded.
  public static func open(_ url: URL) {
    NotificationCenter.default.post(name: urlReceived, object: url.absoluteString)
  }

  /// Delivers browsing-web activities; other activity types are ignored.
  @discardableResult
  public static func open(_ activity: NSUserActivity) -> Bool {
    guard let url = webURL(activity) else { return false }
    open(url)
    return true
  }

  /// Suppresses a legacy launch callback already exposed through getInitialURL().
  public static func openFromApplication(_ url: URL) {
    let launchURL = applicationLaunchURL
    applicationLaunchURL = nil
    if url != launchURL { open(url) }
  }

  /// Ends legacy launch deduplication before subsequent user-initiated URL opens.
  public static func didBecomeActive() {
    applicationLaunchURL = nil
  }

  fileprivate static func getInitialURL() -> any Promise<String?> {
    return .resolved(with: initialURL)
  }

  private static func completeInitialURL(_ url: URL?) {
    guard !initialized else { return }
    initialized = true
    initialURL = url?.absoluteString
  }

  private static func webURL(_ activity: NSUserActivity?) -> URL? {
    guard activity?.activityType == NSUserActivityTypeBrowsingWeb else { return nil }
    return activity?.webpageURL
  }
}
