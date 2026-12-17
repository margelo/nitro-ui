package import Foundation
internal import UIKit
package import WidgetKit
internal import NitroModules

final class HybridWidgets: HybridWidgetsSpec {
  static func reloadTimelines(kind: String) throws {
    WidgetCenter.shared.reloadTimelines(ofKind: kind)
  }

  static func reloadAllTimelines() throws {
    WidgetCenter.shared.reloadAllTimelines()
  }

  static func reloadControls(kind: String) throws {
    if #available(iOS 18.0, *) {
      ControlCenter.shared.reloadControls(ofKind: kind)
    }
  }

  static func reloadAllControls() throws {
    if #available(iOS 18.0, *) {
      ControlCenter.shared.reloadAllControls()
    }
  }

  static func saveTimeline(kind: String, family: WidgetFamily, json: String) throws {
    try SavedTimelines.save(json, kind: kind, family: family)
  }

  static func getSavedTimeline(kind: String, family: WidgetFamily) throws -> String? {
    return try SavedTimelines.read(kind: kind, family: family)
  }

  static func getAppGroup() throws -> String? {
    return AppGroup.identifier
  }

  static func setData(kind: String, json: String) throws {
    try AppGroup.defaults().set(json, forKey: AppGroup.dataKey(kind))
    WidgetCenter.shared.reloadTimelines(ofKind: kind)
    // A control can read the same data, so it redraws too.
    try reloadControls(kind: kind)
  }

  static func getData(kind: String) throws -> String? {
    return try AppGroup.defaults().string(forKey: AppGroup.dataKey(kind))
  }

  static func removeData(kind: String) throws {
    try AppGroup.defaults().removeObject(forKey: AppGroup.dataKey(kind))
    WidgetCenter.shared.reloadTimelines(ofKind: kind)
    // A control can read the same data, so it redraws too.
    try reloadControls(kind: kind)
  }

  static func getAppGroupPath() throws -> String? {
    guard AppGroup.identifier != nil else { return nil }
    return try AppGroup.containerURL().path
  }

  static func preloadImage(key: String, url: String, maxBytes: Double) throws -> any Promise<Void> {
    guard maxBytes.isFinite, maxBytes > 0 else {
      throw AppGroupError(description: "maxBytes must be a positive finite number.")
    }
    let limit = Int64(min(maxBytes, Double(Int64.max)))
    guard let source = URL(string: url), let scheme = source.scheme?.lowercased(), scheme == "https" || scheme == "http" else {
      throw AppGroupError(description: "\(url) must be a valid http or https URL.")
    }
    let destination = try AppGroup.imageURL(key)
    let promise: any Promise<Void> = .pending()
    Task {
      let manager = FileManager.default
      let directory = destination.deletingLastPathComponent()
      let tempURL = directory.appendingPathComponent(".tmp-\(UUID().uuidString)")
      do {
        let (bytes, response) = try await URLSession.shared.bytes(from: source)
        guard let http = response as? HTTPURLResponse else {
          throw AppGroupError(description: "Downloading \(url) did not return an HTTP response.")
        }
        guard (200..<300).contains(http.statusCode) else {
          throw AppGroupError(description: "Downloading \(url) failed with status \(http.statusCode).")
        }
        if response.expectedContentLength > limit {
          throw AppGroupError(description: "The image at \(url) is \(response.expectedContentLength) bytes, over the limit of \(limit). Widgets have little memory to decode images.")
        }
        var data = Data()
        if response.expectedContentLength > 0 {
          data.reserveCapacity(Int(min(response.expectedContentLength, limit)))
        }
        for try await byte in bytes {
          if Int64(data.count) >= limit {
            throw AppGroupError(description: "The image at \(url) is over the limit of \(limit) bytes. Widgets have little memory to decode images.")
          }
          data.append(byte)
        }
        try manager.createDirectory(at: directory, withIntermediateDirectories: true)
        try data.write(to: tempURL, options: .atomic)
        _ = try manager.replaceItemAt(destination, withItemAt: tempURL)
        promise.resolve()
      } catch {
        _ = try? manager.removeItem(at: tempURL)
        promise.reject(error: error)
      }
    }
    return promise
  }

  static func removeImage(key: String) throws {
    let url = try AppGroup.imageURL(key)
    if FileManager.default.fileExists(atPath: url.path) {
      try FileManager.default.removeItem(at: url)
    }
  }

  static func setParameterOptions(kind: String, parameter: String, json: String) throws {
    try AppGroup.defaults().set(json, forKey: AppGroup.optionsKey(kind, parameter))
    WidgetCenter.shared.reloadTimelines(ofKind: kind)
  }

  static func installDevBundle(url: String) throws -> any Promise<Void> {
    #if DEBUG
    // Without an App Group the extension can't see the bundle, and widgets reload on rebuilds only.
    guard AppGroup.identifier != nil else {
      let promise: any Promise<Void> = .resolved()
      return promise
    }
    guard let source = URL(string: url), let scheme = source.scheme?.lowercased(), scheme == "http" || scheme == "https" else {
      throw AppGroupError(description: "\(url) must be a valid http or https URL.")
    }
    let destination = try AppGroup.devBundleURL()
    let promise: any Promise<Void> = .pending()
    URLSession.shared.downloadTask(with: source) { location, response, error in
      let manager = FileManager.default
      let directory = destination.deletingLastPathComponent()
      let tempURL = directory.appendingPathComponent(".widgets-\(UUID().uuidString).tmp")
      do {
        if let error { throw error }
        guard let location else { throw AppGroupError(description: "Downloading \(url) returned no file.") }
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
          let code = (response as? HTTPURLResponse)?.statusCode ?? 0
          throw AppGroupError(description: "The dev server has no widgets bundle (status \(code)).")
        }
        try manager.createDirectory(at: directory, withIntermediateDirectories: true)
        try manager.moveItem(at: location, to: tempURL)
        _ = try manager.replaceItemAt(destination, withItemAt: tempURL)
        WidgetCenter.shared.reloadAllTimelines()
        if #available(iOS 18.0, *) {
          ControlCenter.shared.reloadAllControls()
        }
        promise.resolve()
      } catch {
        _ = try? manager.removeItem(at: tempURL)
        promise.reject(error: error)
      }
    }.resume()
    return promise
    #else
    let _ = url
    let promise: any Promise<Void> = .resolved()
    return promise
    #endif
  }

  static func setOnAction(listener: (any Callback<(String), Void>)?) throws {
    if let listener {
      WidgetActionEvents.listen { json in listener.callAndForget(json) }
    } else {
      WidgetActionEvents.listen(nil)
    }
  }

  static func getPlacedWidgets() throws -> any Promise<[PlacedWidget]> {
    let promise: any Promise<[PlacedWidget]> = .pending()
    WidgetCenter.shared.getCurrentConfigurations { result in
      switch result {
      case .success(let configurations):
        promise.resolve(result: configurations.map { PlacedWidget(kind: $0.kind, family: WidgetFamily($0.family)) })
      case .failure(let error):
        promise.reject(error: error)
      }
    }
    return promise
  }

  static func invalidateRecommendations() throws {
    if #available(iOS 17.0, *) {
      WidgetCenter.shared.invalidateConfigurationRecommendations()
    }
  }

  static func setOnPushToken(listener: (any Callback<(String), Void>)?) throws {
    if let listener {
      WidgetPushEvents.listen { json in listener.callAndForget(json) }
    } else {
      WidgetPushEvents.listen(nil)
    }
  }

  static func setOnControlPushToken(listener: (any Callback<(String), Void>)?) throws {
    if let listener {
      ControlPushEvents.listen { json in listener.callAndForget(json) }
    } else {
      ControlPushEvents.listen(nil)
    }
  }
}

/// Hands iOS 18+ Control Center push token updates from the extension to the app via the App Group.
package enum ControlPushEvents {
  private static var notification: String {
    "\(AppGroup.identifier ?? "com.margelo.nitro-ui").controls.push"
  }
  private static let maxQueued = 20
  private static let lock = NSLock()
  nonisolated(unsafe) private static var listener: ((String) -> Void)?
  nonisolated(unsafe) private static var observing = false

  private static func directory() throws -> URL {
    let dir = try AppGroup.containerURL().appendingPathComponent("NitroControlPushEvents", isDirectory: true)
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
  }

  package static func record(controls: [(id: String, kind: String, token: String)]) {
    let items: [[String: String]] = controls.map { ["id": $0.id, "kind": $0.kind, "token": $0.token] }
    let payload: [String: Any] = ["controls": items]
    guard let data = try? JSONSerialization.data(withJSONObject: payload) else { return }
    guard let dir = try? directory() else { return }
    let stamp = String(format: "%020llu", UInt64(max(Date().timeIntervalSince1970 * 1_000_000, 0)))
    let file = dir.appendingPathComponent("\(stamp)-\(UUID().uuidString).json")
    try? data.write(to: file, options: .atomic)
    prune(in: dir)
    CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(), CFNotificationName(notification as CFString), nil, nil, true)
  }

  private static func prune(in dir: URL) {
    let manager = FileManager.default
    guard let files = try? manager.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil) else { return }
    let sorted = files.filter { $0.pathExtension == "json" }.sorted { $0.lastPathComponent < $1.lastPathComponent }
    let excess = sorted.count - maxQueued
    guard excess > 0 else { return }
    for old in sorted.prefix(excess) {
      _ = try? manager.removeItem(at: old)
    }
  }

  static func listen(_ newListener: ((String) -> Void)?) {
    var shouldObserve = false
    lock.lock()
    listener = newListener
    if newListener != nil && observing == false {
      observing = true
      shouldObserve = true
    }
    lock.unlock()
    if shouldObserve {
      CFNotificationCenterAddObserver(
        CFNotificationCenterGetDarwinNotifyCenter(), nil,
        { _, _, _, _, _ in DispatchQueue.main.async { ControlPushEvents.drain() } },
        notification as CFString, nil, .deliverImmediately
      )
      NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
        ControlPushEvents.drain()
      }
    }
    if newListener != nil {
      drain()
    }
  }

  private static func drain() {
    lock.lock()
    let currentListener = listener
    lock.unlock()
    guard let currentListener, let dir = try? directory() else { return }
    let manager = FileManager.default
    guard let files = try? manager.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil) else { return }
    let sorted = files.filter { $0.pathExtension == "json" }.sorted { $0.lastPathComponent < $1.lastPathComponent }
    var events: [String] = []
    for file in sorted {
      guard let data = try? Data(contentsOf: file), let json = String(data: data, encoding: .utf8) else {
        _ = try? manager.removeItem(at: file)
        continue
      }
      if (try? manager.removeItem(at: file)) != nil {
        events.append(json)
      }
    }
    for json in events { currentListener(json) }
  }
}

/// Hands iOS 26+ WidgetKit push token updates from the extension to the app via the App Group.
package enum WidgetPushEvents {
  private static var notification: String {
    "\(AppGroup.identifier ?? "com.margelo.nitro-ui").widgets.push"
  }
  private static let maxQueued = 20
  private static let lock = NSLock()
  nonisolated(unsafe) private static var listener: ((String) -> Void)?
  nonisolated(unsafe) private static var observing = false

  private static func directory() throws -> URL {
    let dir = try AppGroup.containerURL().appendingPathComponent("NitroWidgetPushEvents", isDirectory: true)
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
  }

  package static func record(tokenHex: String, widgets: [(kind: String, family: WidgetFamily)]) {
    let widgetItems: [[String: String]] = widgets.map { ["kind": $0.kind, "family": $0.family.stringValue] }
    let payload: [String: Any] = ["token": tokenHex, "widgets": widgetItems]
    guard let data = try? JSONSerialization.data(withJSONObject: payload) else { return }
    guard let dir = try? directory() else { return }
    let stamp = String(format: "%020llu", UInt64(max(Date().timeIntervalSince1970 * 1_000_000, 0)))
    let file = dir.appendingPathComponent("\(stamp)-\(UUID().uuidString).json")
    try? data.write(to: file, options: .atomic)
    prune(in: dir)
    CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(), CFNotificationName(notification as CFString), nil, nil, true)
  }

  private static func prune(in dir: URL) {
    let manager = FileManager.default
    guard let files = try? manager.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil) else { return }
    let sorted = files.filter { $0.pathExtension == "json" }.sorted { $0.lastPathComponent < $1.lastPathComponent }
    let excess = sorted.count - maxQueued
    guard excess > 0 else { return }
    for old in sorted.prefix(excess) {
      _ = try? manager.removeItem(at: old)
    }
  }

  static func listen(_ newListener: ((String) -> Void)?) {
    var shouldObserve = false
    lock.lock()
    listener = newListener
    if newListener != nil && observing == false {
      observing = true
      shouldObserve = true
    }
    lock.unlock()
    if shouldObserve {
      CFNotificationCenterAddObserver(
        CFNotificationCenterGetDarwinNotifyCenter(), nil,
        { _, _, _, _, _ in DispatchQueue.main.async { WidgetPushEvents.drain() } },
        notification as CFString, nil, .deliverImmediately
      )
      NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
        WidgetPushEvents.drain()
      }
    }
    if newListener != nil {
      drain()
    }
  }

  private static func drain() {
    lock.lock()
    let currentListener = listener
    lock.unlock()
    guard let currentListener, let dir = try? directory() else { return }
    let manager = FileManager.default
    guard let files = try? manager.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil) else { return }
    let sorted = files.filter { $0.pathExtension == "json" }.sorted { $0.lastPathComponent < $1.lastPathComponent }
    var events: [String] = []
    for file in sorted {
      guard let data = try? Data(contentsOf: file), let json = String(data: data, encoding: .utf8) else {
        _ = try? manager.removeItem(at: file)
        continue
      }
      if (try? manager.removeItem(at: file)) != nil {
        events.append(json)
      }
    }
    for json in events { currentListener(json) }
  }
}

/// Hands actions that widget buttons and toggles performed in the extension to the app. The extension
/// writes each event as an atomic file in the App Group and posts a scoped Darwin notification. The app
/// drains files individually when notified, when it becomes active, and when a listener is set, so
/// concurrent writes across processes cannot lose or duplicate events.
package enum WidgetActionEvents {
  private static var notification: String {
    "\(AppGroup.identifier ?? "com.margelo.nitro-ui").widgets.action"
  }
  /// Bounds the queue when the app doesn't listen.
  private static let maxQueued = 50
  private static let lock = NSLock()
  nonisolated(unsafe) private static var listener: ((String) -> Void)?
  nonisolated(unsafe) private static var observing = false

  private static func actionsDirectory() throws -> URL {
    let directory = try AppGroup.containerURL().appendingPathComponent("NitroWidgetActions", isDirectory: true)
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    return directory
  }

  /// Called in the extension after an action ran.
  package static func record(kind: String, action: String, value: Bool?) {
    let event: [String: Any] = ["kind": kind, "action": action, "value": value.map { $0 as Any } ?? NSNull()]
    guard let data = try? JSONSerialization.data(withJSONObject: event) else { return }
    guard let directory = try? actionsDirectory() else { return }
    let stamp = String(format: "%020llu", UInt64(max(Date().timeIntervalSince1970 * 1_000_000, 0)))
    let file = directory.appendingPathComponent("\(stamp)-\(UUID().uuidString).json")
    try? data.write(to: file, options: .atomic)
    prune(in: directory)
    CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(), CFNotificationName(notification as CFString), nil, nil, true)
  }

  private static func prune(in directory: URL) {
    let manager = FileManager.default
    guard let files = try? manager.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil) else { return }
    let sorted = files.filter { $0.pathExtension == "json" }.sorted { $0.lastPathComponent < $1.lastPathComponent }
    let excess = sorted.count - maxQueued
    guard excess > 0 else { return }
    for old in sorted.prefix(excess) {
      _ = try? manager.removeItem(at: old)
    }
  }

  static func listen(_ newListener: ((String) -> Void)?) {
    var shouldObserve = false
    lock.lock()
    listener = newListener
    if newListener != nil && observing == false {
      observing = true
      shouldObserve = true
    }
    lock.unlock()
    if shouldObserve {
      CFNotificationCenterAddObserver(
        CFNotificationCenterGetDarwinNotifyCenter(), nil,
        { _, _, _, _, _ in DispatchQueue.main.async { WidgetActionEvents.drain() } },
        notification as CFString, nil, .deliverImmediately
      )
      NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
        WidgetActionEvents.drain()
      }
    }
    if newListener != nil {
      drain()
    }
  }

  private static func drain() {
    lock.lock()
    let currentListener = listener
    lock.unlock()
    guard let currentListener, let directory = try? actionsDirectory() else { return }
    let manager = FileManager.default
    guard let files = try? manager.contentsOfDirectory(at: directory, includingPropertiesForKeys: nil) else { return }
    let sorted = files.filter { $0.pathExtension == "json" }.sorted { $0.lastPathComponent < $1.lastPathComponent }
    var events: [String] = []
    for file in sorted {
      guard let data = try? Data(contentsOf: file), let json = String(data: data, encoding: .utf8) else {
        _ = try? manager.removeItem(at: file)
        continue
      }
      if (try? manager.removeItem(at: file)) != nil {
        events.append(json)
      }
    }
    for json in events { currentListener(json) }
  }
}

/// The App Group the app and its widget extension share. `nitro-ui prepare` writes its identifier
/// into both Info.plist files as `NitroUIAppGroup`.
package enum AppGroup {
  package static let identifier: String? = {
    guard let value = Bundle.main.object(forInfoDictionaryKey: "NitroUIAppGroup") as? String else { return nil }
    // An unset build setting expands to an empty string.
    return value.isEmpty ? nil : value
  }()

  package static func defaults() throws -> UserDefaults {
    guard let identifier else {
      throw AppGroupError(description: "Widget data needs an App Group. Set ios.appGroup in app.json, then run nitro-ui prepare and rebuild.")
    }
    // UserDefaults(suiteName:) returns a non-nil detached store without the entitlement, so check the container too.
    _ = try containerURL()
    guard let defaults = UserDefaults(suiteName: identifier) else {
      throw AppGroupError(description: "Could not open the App Group \(identifier). Check that both the app and the widget extension have the App Groups capability.")
    }
    return defaults
  }

  package static func containerURL() throws -> URL {
    guard let identifier else {
      throw AppGroupError(description: "Widget files need an App Group. Set ios.appGroup in app.json, then run nitro-ui prepare and rebuild.")
    }
    guard let url = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: identifier) else {
      throw AppGroupError(description: "Could not open the App Group container \(identifier). Check that both the app and the widget extension have the App Groups capability.")
    }
    return url
  }

  /// Matches the path JavaScript builds for `<Image source={{ key }} />`.
  static func imageURL(_ key: String) throws -> URL {
    guard !key.isEmpty, key != ".", key != ".." else {
      throw AppGroupError(description: "Image key \"\(key)\" is not valid.")
    }
    // The characters `encodeURIComponent` leaves alone.
    let unreserved = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.!~*'()")
    guard let name = key.addingPercentEncoding(withAllowedCharacters: unreserved), !name.isEmpty, name != ".", name != "..", name.utf8.count <= 255 else {
      throw AppGroupError(description: "Image key \"\(key)\" is not valid.")
    }
    let directory = try containerURL().appendingPathComponent("NitroWidgetImages", isDirectory: true).standardizedFileURL
    let url = directory.appendingPathComponent(name).standardizedFileURL
    guard url.deletingLastPathComponent() == directory else {
      throw AppGroupError(description: "Image key \"\(key)\" resolves outside NitroWidgetImages.")
    }
    return url
  }

  static func optionsKey(_ kind: String, _ parameter: String) -> String {
    return "nitro-ui.widgets.options.\(kind).\(parameter)"
  }

  /// The choices the app set for a `dynamic` parameter, in order. Empty without an App Group or choices.
  package static func parameterOptions(kind: String, parameter: String) -> [(value: String, title: String)] {
    guard let json = try? defaults().string(forKey: optionsKey(kind, parameter)), let data = json.data(using: .utf8) else { return [] }
    guard let items = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { return [] }
    return items.compactMap { item in
      guard let value = (item["value"] as? String) ?? (item["id"] as? String), let title = item["title"] as? String else { return nil }
      return (value: value, title: title)
    }
  }

  /// Structured choices set via `Widgets.setEntityOptions`, preserving subtitle, SF Symbol, and custom fields JSON.
  package static func entityOptions(kind: String, parameter: String) -> [(id: String, title: String, subtitle: String?, image: String?, rawJson: String)] {
    guard let json = try? defaults().string(forKey: optionsKey(kind, parameter)), let data = json.data(using: .utf8) else { return [] }
    guard let items = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { return [] }
    return items.compactMap { item in
      guard let id = (item["id"] as? String) ?? (item["value"] as? String), let title = item["title"] as? String else { return nil }
      let subtitle = item["subtitle"] as? String
      let image = item["image"] as? String
      var normalized: [String: Any] = ["id": id, "title": title]
      if let subtitle { normalized["subtitle"] = subtitle }
      if let image { normalized["image"] = image }
      if let fields = item["fields"] as? [String: Any] { normalized["fields"] = fields }
      guard let encoded = try? JSONSerialization.data(withJSONObject: normalized),
            let rawJson = String(data: encoded, encoding: .utf8) else { return nil }
      return (id: id, title: title, subtitle: subtitle, image: image, rawJson: rawJson)
    }
  }

  /// The widgets bundle the app downloaded from the dev server. Only debug builds of the extension load it.
  package static func devBundleURL() throws -> URL {
    return try containerURL().appendingPathComponent("NitroWidgetsDev/widgets.js")
  }

  static func dataKey(_ kind: String) -> String {
    return "nitro-ui.widgets.data.\(kind)"
  }
}

package struct AppGroupError: Error, CustomStringConvertible {
  package let description: String
}

extension WidgetFamily {
  /// Maps WidgetKit's family. Shared by the app, which reads placed widgets, and the extension.
  package init(_ family: WidgetKit.WidgetFamily) {
    switch family {
    case .systemSmall: self = .small
    case .systemMedium: self = .medium
    case .systemLarge: self = .large
    case .systemExtraLarge: self = .extralarge
    case .accessoryCircular: self = .accessorycircular
    case .accessoryRectangular: self = .accessoryrectangular
    case .accessoryInline: self = .accessoryinline
    @unknown default: self = .small
    }
  }
}
