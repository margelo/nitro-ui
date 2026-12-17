public import SwiftUI
public import WidgetKit
public import AppIntents
public import CoreLocation
public import NitroUIRuntimeCore
internal import NitroUISwiftUI
internal import NitroWidgets
internal import UniformTypeIdentifiers
internal import os

public struct NitroWidgetEntry: TimelineEntry {
  public let date: Date
  public let relevance: TimelineEntryRelevance?
  let content: Content
  /// Opened when the widget is tapped. Without one, a tap opens the app.
  let url: URL?

  enum Content {
    /// A view JavaScript rendered.
    case tree(any HybridSwiftUITreeSpec)
    /// Drawn redacted: while JavaScript isn't ready, and in release builds when rendering failed and no earlier timeline is saved.
    case placeholder((any HybridSwiftUITreeSpec)?)
    /// Debug builds show why rendering failed.
    case error(String)
  }

  init(date: Date, content: Content, url: URL? = nil, relevance: TimelineEntryRelevance? = nil) {
    self.date = date
    self.content = content
    self.url = url
    self.relevance = relevance
  }
}

/// Gradient container background for a widget, mirroring `WidgetGradient`.
public struct NitroWidgetBackgroundGradient: Sendable {
  public let colors: [String]
  public let stops: [Double]?
  public let kind: String
  public let direction: String

  public init(colors: [String], stops: [Double]? = nil, kind: String = "linear", direction: String = "vertical") {
    self.colors = colors
    self.stops = stops
    self.kind = kind
    self.direction = direction
  }
}

/// Builds the WidgetKit configuration for a widget defined in JavaScript. Generated code calls this.
public enum NitroWidgetConfiguration {
  @MainActor
  public static func make(
    kind: String,
    displayName: String,
    description: String,
    families: [WidgetKit.WidgetFamily],
    background: String? = nil,
    backgroundGradient: NitroWidgetBackgroundGradient? = nil,
    containerBackgroundRemovable: Bool = true,
    modules: [RuntimeModule]
  ) -> some WidgetConfiguration {
    WidgetHost.shared.configure(modules: modules)
    let color = background.map { Color(nitroColor: $0) } ?? Color(uiColor: .systemBackground)
    return StaticConfiguration(kind: kind, provider: NitroTimelineProvider(kind: kind)) { entry in
      NitroWidgetEntryView(entry: entry, background: color, backgroundGradient: backgroundGradient, kind: kind)
    }
    .configurationDisplayName(displayName)
    .description(description)
    .supportedFamilies(families)
    .containerBackgroundRemovable(containerBackgroundRemovable)
  }
}

/// How long JavaScript gets to return a timeline. WidgetKit ends extensions that take too long,
/// and the gallery waits on snapshots while the user browses.
enum TimelineDeadline {
  static let timeline: Duration = .seconds(10)
  static let preview: Duration = .seconds(2)
}

/// A widget's Edit Widget settings. `nitro-ui prepare` generates one intent per widget with parameters.
@available(iOS 17.0, *)
public protocol NitroWidgetIntent: WidgetConfigurationIntent {
  /// The chosen values by parameter name, as strings, which JavaScript converts to the declared types.
  var nitroConfiguration: [String: String] { get }
  /// Pre-configured suggestions shown by Smart Stacks on iOS 17+.
  static var nitroRecommendations: [AppIntentRecommendation<Self>] { get }
}

@available(iOS 17.0, *)
public extension NitroWidgetIntent {
  static var nitroRecommendations: [AppIntentRecommendation<Self>] { [] }
}

/// Structured entity record read from `Widgets.setEntityOptions`.
public struct NitroWidgetEntityOption: Sendable {
  public let id: String
  public let title: String
  public let subtitle: String?
  public let image: String?
  public let rawJson: String

  public init(id: String, title: String, subtitle: String?, image: String?, rawJson: String) {
    self.id = id
    self.title = title
    self.subtitle = subtitle
    self.image = image
    self.rawJson = rawJson
  }
}

/// Reads the choices the app set for `dynamic` and `entity` parameters. Generated entity queries call this.
public enum NitroWidgetParameterOptions {
  public static func options(kind: String, parameter: String) -> [(value: String, title: String)] {
    return AppGroup.parameterOptions(kind: kind, parameter: parameter)
  }

  public static func entities(kind: String, parameter: String) -> [NitroWidgetEntityOption] {
    return AppGroup.entityOptions(kind: kind, parameter: parameter).map {
      NitroWidgetEntityOption(id: $0.id, title: $0.title, subtitle: $0.subtitle, image: $0.image, rawJson: $0.rawJson)
    }
  }
}

/// Encodes native AppIntents system picker values (`IntentPerson`, `CLPlacemark`, `IntentFile`) to JSON for JavaScript.
public enum NitroWidgetSystemParameterEncoding {
  @available(iOS 16.0, *)
  public static func encodeContact(_ person: IntentPerson?) -> String? {
    guard let person else { return nil }
    let displayName: String
    switch person.name {
    case .displayName(let value):
      displayName = value
    case .components(let components):
      displayName = PersonNameComponentsFormatter().string(from: components)
    case .unknown:
      displayName = ""
    }
    var payload: [String: Any] = ["displayName": displayName]
    if let handle = person.handle {
      switch handle.value {
      case .phoneNumber(let value), .emailAddress(let value), .applicationDefined(let value):
        payload["handle"] = value
      }
    }
    switch person.identifier {
    case .contact(let id), .applicationDefined(let id):
      payload["contactIdentifier"] = id
    case .unknown:
      break
    }
    return encodeJson(payload)
  }

  public static func encodeLocation(_ placemark: CLPlacemark?) -> String? {
    guard let placemark else { return nil }
    var payload: [String: Any] = [:]
    if let name = placemark.name { payload["name"] = name }
    if let locality = placemark.locality { payload["locality"] = locality }
    if let country = placemark.country { payload["country"] = country }
    if let coordinate = placemark.location?.coordinate {
      payload["latitude"] = coordinate.latitude
      payload["longitude"] = coordinate.longitude
    }
    return encodeJson(payload)
  }

  @available(iOS 16.0, *)
  public static func encodeFile(_ file: IntentFile?) -> String? {
    guard let file else { return nil }
    var payload: [String: Any] = ["filename": file.filename]
    if let url = file.fileURL?.absoluteString { payload["url"] = url }
    if let mimeType = file.type?.preferredMIMEType { payload["mimeType"] = mimeType }
    if let uti = file.type?.identifier { payload["uti"] = uti }
    return encodeJson(payload)
  }

  // Sorted, because the saved timeline of a configuration is found by these strings.
  private static func encodeJson(_ object: [String: Any]) -> String? {
    guard let data = try? JSONSerialization.data(withJSONObject: object, options: .sortedKeys) else { return nil }
    return String(data: data, encoding: .utf8)
  }
}

extension NitroWidgetConfiguration {
  /// Builds an `AppIntentConfiguration` for a widget with parameters, so users can edit it.
  @available(iOS 17.0, *)
  @MainActor
  public static func make<Intent: NitroWidgetIntent>(
    kind: String,
    displayName: String,
    description: String,
    families: [WidgetKit.WidgetFamily],
    background: String? = nil,
    backgroundGradient: NitroWidgetBackgroundGradient? = nil,
    containerBackgroundRemovable: Bool = true,
    intent: Intent.Type,
    modules: [RuntimeModule]
  ) -> some WidgetConfiguration {
    WidgetHost.shared.configure(modules: modules)
    let color = background.map { Color(nitroColor: $0) } ?? Color(uiColor: .systemBackground)
    return AppIntentConfiguration(kind: kind, intent: intent, provider: NitroIntentTimelineProvider<Intent>(kind: kind)) { entry in
      NitroWidgetEntryView(entry: entry, background: color, backgroundGradient: backgroundGradient, kind: kind)
    }
    .configurationDisplayName(displayName)
    .description(description)
    .supportedFamilies(families)
    .containerBackgroundRemovable(containerBackgroundRemovable)
  }
}

@available(iOS 17.0, *)
struct NitroIntentTimelineProvider<Intent: NitroWidgetIntent>: AppIntentTimelineProvider {
  let kind: String

  func placeholder(in context: Context) -> NitroWidgetEntry {
    return NitroTimelineProvider(kind: kind).placeholder(in: context)
  }

  func snapshot(for configuration: Intent, in context: Context) async -> NitroWidgetEntry {
    let widgetContext = WidgetContext(context, configuration: configuration.nitroConfiguration)
    return await snapshotEntry(kind: kind, context: widgetContext)
  }

  func timeline(for configuration: Intent, in context: Context) async -> Timeline<NitroWidgetEntry> {
    let widgetContext = WidgetContext(context, configuration: configuration.nitroConfiguration)
    return await timelineEntries(kind: kind, context: widgetContext)
  }

  func recommendations() -> [AppIntentRecommendation<Intent>] {
    return Intent.nitroRecommendations
  }
}

struct NitroTimelineProvider: TimelineProvider {
  let kind: String

  /// WidgetKit asks for placeholders synchronously, on a thread of its choice. JavaScript runs on the main
  /// thread, so other threads get a cached placeholder, or an empty one while the cache fills.
  func placeholder(in context: Context) -> NitroWidgetEntry {
    let widgetContext = WidgetContext(context, configuration: [:])
    if Thread.isMainThread {
      let content: NitroWidgetEntry.Content = MainActor.assumeIsolated {
        do {
          return .tree(try loadPlaceholder(kind: kind, context: widgetContext))
        } catch {
          return placeholderFailure(error, kind: kind)
        }
      }
      return NitroWidgetEntry(date: .now, content: content)
    }
    if let tree = PlaceholderCache.shared.tree(kind: kind, family: widgetContext.family) {
      return NitroWidgetEntry(date: .now, content: .tree(tree))
    }
    let kind = kind
    Task { @MainActor in
      _ = renderPlaceholder(kind: kind, context: widgetContext)
    }
    return NitroWidgetEntry(date: .now, content: .placeholder(nil))
  }

  func getSnapshot(in context: Context, completion: @escaping (NitroWidgetEntry) -> Void) {
    let widgetContext = WidgetContext(context, configuration: [:])
    let kind = kind
    Task { @MainActor in
      completion(await snapshotEntry(kind: kind, context: widgetContext))
    }
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<NitroWidgetEntry>) -> Void) {
    let widgetContext = WidgetContext(context, configuration: [:])
    let kind = kind
    Task { @MainActor in
      completion(await timelineEntries(kind: kind, context: widgetContext))
    }
  }
}

/// The gallery shows snapshots, so give it real data when the timeline is quick, and the placeholder otherwise.
@MainActor
private func snapshotEntry(kind: String, context: WidgetContext) async -> NitroWidgetEntry {
  do {
    let timeline = try await loadTimeline(kind: kind, context: context, deadline: context.isPreview ? TimelineDeadline.preview : TimelineDeadline.timeline)
    guard let first = timeline.entries.first else {
      throw WidgetRenderError(description: "The \(kind) timeline has no entries.")
    }
    return NitroWidgetEntry(first, date: .now)
  } catch {
    if context.isPreview, let tree = renderPlaceholder(kind: kind, context: context) {
      widgetLogger.info("Showing the \(kind, privacy: .public) placeholder in the gallery: \(String(describing: error), privacy: .public)")
      return NitroWidgetEntry(date: .now, content: .tree(tree))
    }
    let entries = failureEntries(error, kind: kind, context: context)
    // A snapshot is one entry, so use the one WidgetKit would show from this timeline now.
    return entries.last { $0.date <= .now } ?? entries[0]
  }
}

@MainActor
private func timelineEntries(kind: String, context: WidgetContext) async -> Timeline<NitroWidgetEntry> {
  do {
    let timeline = try await loadTimeline(kind: kind, context: context, deadline: TimelineDeadline.timeline)
    guard !timeline.entries.isEmpty else {
      throw WidgetRenderError(description: "The \(kind) timeline has no entries.")
    }
    let entries = timeline.entries.map { NitroWidgetEntry($0, date: Date(milliseconds: $0.date)) }
    // Later placeholder requests from other threads can then be answered without waiting. This runs after
    // WidgetKit has the timeline, so a reload doesn't wait for the extra render.
    Task { @MainActor in
      _ = renderPlaceholder(kind: kind, context: context)
    }
    return Timeline(entries: entries, policy: TimelineReloadPolicy(timeline))
  } catch {
    let entries = failureEntries(error, kind: kind, context: context)
    return Timeline(entries: entries, policy: .after(.now.addingTimeInterval(15 * 60)))
  }
}

@MainActor
private func loadTimeline(kind: String, context: WidgetContext, deadline: Duration) async throws -> WidgetTimeline {
  return try await withDeadline(deadline, kind: kind) {
    try await WidgetHost.shared.track {
      return try await WidgetProviders.timeline(kind: kind, context: context)
    }
  }
}

/// Renders the placeholder once per kind and family, and caches it for threads that can't wait for JavaScript.
@MainActor
private func renderPlaceholder(kind: String, context: WidgetContext) -> (any HybridSwiftUITreeSpec)? {
  do {
    return try loadPlaceholder(kind: kind, context: context)
  } catch {
    widgetLogger.error("The \(kind, privacy: .public) placeholder failed to render: \(String(describing: error), privacy: .public)")
    return nil
  }
}

@MainActor
private func loadPlaceholder(kind: String, context: WidgetContext) throws -> any HybridSwiftUITreeSpec {
  if let tree = PlaceholderCache.shared.tree(kind: kind, family: context.family) {
    return tree
  }
  try WidgetHost.shared.loadIfNeeded()
  let tree = try WidgetProviders.placeholder(kind: kind, context: context)
  PlaceholderCache.shared.store(tree, kind: kind, family: context.family)
  return tree
}

/// Like `failureEntries(_:kind:context:)` for a placeholder that failed: Debug builds show the error,
/// Release builds show an empty redacted placeholder.
@MainActor
private func placeholderFailure(_ error: any Error, kind: String) -> NitroWidgetEntry.Content {
  widgetLogger.error("The \(kind, privacy: .public) placeholder failed to render: \(String(describing: error), privacy: .public)")
  #if DEBUG
  return .error(String(describing: error))
  #else
  return .placeholder(nil)
  #endif
}

/// What a widget shows when its timeline failed. Never empty. Debug builds show the error on the widget.
/// Release builds log it and keep the last timeline that succeeded, so a short network problem doesn't
/// clear the widget. Without one, they show the redacted placeholder.
@MainActor
private func failureEntries(_ error: any Error, kind: String, context: WidgetContext) -> [NitroWidgetEntry] {
  widgetLogger.error("The \(kind, privacy: .public) widget failed to render: \(String(describing: error), privacy: .public)")
  #if DEBUG
  return [NitroWidgetEntry(date: .now, content: .error(String(describing: error)))]
  #else
  do {
    try WidgetHost.shared.loadIfNeeded()
    let saved = try WidgetProviders.savedEntries(kind: kind, context: context)
    if !saved.isEmpty {
      return saved.map { NitroWidgetEntry($0, date: Date(milliseconds: $0.date)) }
    }
  } catch {
    widgetLogger.error("The saved \(kind, privacy: .public) timeline failed to load: \(String(describing: error), privacy: .public)")
  }
  return [NitroWidgetEntry(date: .now, content: .placeholder(renderPlaceholder(kind: kind, context: context)))]
  #endif
}

/// Returns the operation's result, or throws once the deadline passes. A JavaScript promise can't be
/// cancelled, so the operation may still finish later; its result is then dropped.
@MainActor
func withDeadline<T>(_ deadline: Duration, kind: String, what: String = "timeline", _ operation: @escaping @MainActor () async throws -> T) async throws -> T {
  try await withCheckedThrowingContinuation { continuation in
    let state = DeadlineState()
    let work = Task { @MainActor in
      do {
        let value = try await operation()
        state.finish { continuation.resume(returning: value) }
      } catch {
        state.finish { continuation.resume(throwing: error) }
      }
    }
    state.timer = Task { @MainActor in
      try? await Task.sleep(for: deadline)
      if Task.isCancelled { return }
      work.cancel()
      state.finish { continuation.resume(throwing: WidgetRenderError(description: "The \(kind) \(what) didn't finish within \(deadline).")) }
    }
  }
}

/// Resumes a continuation once, from whichever of the operation and the timer ends first.
private final class DeadlineState: @unchecked Sendable {
  private let lock = NSLock()
  private var finished = false
  private var _timer: Task<Void, Never>?

  var timer: Task<Void, Never>? {
    get { lock.withLock { _timer } }
    set { lock.withLock { _timer = newValue } }
  }

  func finish(_ resume: () -> Void) {
    let first = lock.withLock {
      defer { finished = true }
      return !finished
    }
    guard first else { return }
    timer?.cancel()
    resume()
  }
}

/// Placeholders JavaScript rendered, by kind and family. Read from any thread.
final class PlaceholderCache: @unchecked Sendable {
  static let shared = PlaceholderCache()

  private struct Key: Hashable {
    let kind: String
    let family: NitroWidgets.WidgetFamily
  }

  private let lock = NSLock()
  private var trees: [Key: any HybridSwiftUITreeSpec] = [:]

  func tree(kind: String, family: NitroWidgets.WidgetFamily) -> (any HybridSwiftUITreeSpec)? {
    lock.withLock { trees[Key(kind: kind, family: family)] }
  }

  func store(_ tree: any HybridSwiftUITreeSpec, kind: String, family: NitroWidgets.WidgetFamily) {
    lock.withLock { trees[Key(kind: kind, family: family)] = tree }
  }

  func removeAll() {
    lock.withLock { trees.removeAll() }
  }
}

struct WidgetRenderError: Error, CustomStringConvertible {
  let description: String
}

extension NitroWidgetEntry {
  init(_ entry: WidgetTimelineEntry, date: Date) {
    let url = entry.url.flatMap { URL(string: $0) }
    if let text = entry.url, url == nil {
      widgetLogger.error("Ignoring the entry URL \(text, privacy: .public), which is not a valid URL.")
    }
    let relevance: TimelineEntryRelevance? = entry.relevance.map {
      TimelineEntryRelevance(score: Float($0.score), duration: $0.duration ?? 0)
    }
    self.init(date: date, content: .tree(entry.view), url: url, relevance: relevance)
  }
}

extension Date {
  init(milliseconds: Double) {
    self.init(timeIntervalSince1970: milliseconds / 1000)
  }
}

extension TimelineReloadPolicy {
  init(_ timeline: WidgetTimeline) {
    switch timeline.reloadPolicy {
    case .never:
      self = .never
    case .after:
      if let reloadDate = timeline.reloadDate, reloadDate.isFinite {
        self = .after(Date(milliseconds: reloadDate))
      } else {
        self = .atEnd
      }
    case .atend:
      self = .atEnd
    }
  }
}

extension WidgetContext {
  init(_ context: TimelineProviderContext, configuration: [String: String]) {
    let scheme: WidgetColorScheme?
    if let firstScheme = context.environmentVariants.colorScheme?.first {
      scheme = firstScheme == .dark ? .dark : .light
    } else {
      scheme = nil
    }
    self.init(
      family: NitroWidgets.WidgetFamily(context.family),
      size: WidgetSize(width: context.displaySize.width, height: context.displaySize.height),
      isPreview: context.isPreview,
      configuration: configuration,
      colorScheme: scheme,
      locale: Locale.current.identifier
    )
  }
}

struct NitroWidgetEntryView: View {
  let entry: NitroWidgetEntry
  let background: Color
  @Environment(\.widgetFamily) private var family
  let backgroundGradient: NitroWidgetBackgroundGradient?
  let kind: String

  var body: some View {
    Group {
      switch entry.content {
      case .tree(let tree):
        SwiftUITreeView(tree: tree)
      case .placeholder(let tree):
        Group {
          if let tree {
            SwiftUITreeView(tree: tree)
          } else {
            Color.clear
          }
        }
        .redacted(reason: .placeholder)
      case .error(let message):
        Text(message)
          .font(.system(size: 9, design: .monospaced))
          .foregroundStyle(.red)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      }
    }
    .environment(\.nitroControlActions, NitroWidgetActions.controls(kind: kind))
    .widgetURL(entry.url)
    .widgetBackground(background, gradient: backgroundGradient, family: family)
  }
}

extension WidgetKit.WidgetFamily {
  var isAccessory: Bool {
    switch self {
    case .accessoryCircular, .accessoryRectangular, .accessoryInline: return true
    default: return false
    }
  }
}

extension View {
  @ViewBuilder
  func widgetBackground(_ color: Color, gradient: NitroWidgetBackgroundGradient?, family: WidgetKit.WidgetFamily) -> some View {
    if #available(iOS 17.0, *) {
      self.containerBackground(for: .widget) {
        NitroWidgetBackgroundView(color: color, gradient: gradient)
      }
    } else if family.isAccessory {
      // Lock Screen widgets have no background or margins.
      self
    } else {
      // iOS 16 adds no margins, and a background only covers the view it is applied to.
      self
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .padding()
        .background(NitroWidgetBackgroundView(color: color, gradient: gradient))
    }
  }
}

private struct NitroWidgetBackgroundView: View {
  let color: Color
  let gradient: NitroWidgetBackgroundGradient?

  private var gradientStops: [Gradient.Stop] {
    guard let gradient else { return [] }
    let resolved = gradient.colors.map { Color(nitroColor: $0) }
    if let stops = gradient.stops, stops.count == resolved.count {
      return zip(resolved, stops).map { Gradient.Stop(color: $0.0, location: $0.1) }
    }
    guard resolved.count > 1 else {
      return resolved.map { Gradient.Stop(color: $0, location: 0) }
    }
    let lastIndex = Double(resolved.count - 1)
    return resolved.enumerated().map { index, item in
      Gradient.Stop(color: item, location: Double(index) / lastIndex)
    }
  }

  private func linearPoints(_ direction: String?) -> (UnitPoint, UnitPoint) {
    switch direction {
    case "horizontal": return (.leading, .trailing)
    case "diagonal": return (.topLeading, .bottomTrailing)
    default: return (.top, .bottom)
    }
  }

  var body: some View {
    if let gradient, !gradient.colors.isEmpty {
      let swiftGradient = Gradient(stops: gradientStops)
      switch gradient.kind {
      case "radial":
        RadialGradient(gradient: swiftGradient, center: .center, startRadius: 0, endRadius: 240)
      case "angular":
        AngularGradient(gradient: swiftGradient, center: .center)
      default:
        let (start, end) = linearPoints(gradient.direction)
        LinearGradient(gradient: swiftGradient, startPoint: start, endPoint: end)
      }
    } else {
      color
    }
  }
}

public extension WidgetConfiguration {
  @MainActor
  func nitroWidgetPushHandler() -> some WidgetConfiguration {
    #if compiler(>=6.2)
    if #available(iOS 26.0, *) {
      return self.pushHandler(NitroWidgetPushHandler.self)
    }
    #endif
    return self
  }
}

#if compiler(>=6.2)
@available(iOS 26.0, *)
struct NitroWidgetPushHandler: WidgetPushHandler {
  init() {}

  func pushTokenDidChange(_ pushInfo: WidgetPushInfo, widgets: [WidgetInfo]) {
    let hex = pushInfo.token.map { String(format: "%02x", $0) }.joined()
    let mapped = widgets.map { (kind: $0.kind, family: NitroWidgets.WidgetFamily($0.family)) }
    WidgetPushEvents.record(tokenHex: hex, widgets: mapped)
  }
}
#endif
