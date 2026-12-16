public import SwiftUI
public import WidgetKit
public import NitroUIRuntimeCore
internal import NitroUISwiftUI
internal import NitroWidgets

public struct NitroWidgetEntry: TimelineEntry {
  public let date: Date
  let content: Content

  enum Content {
    case tree(any HybridSwiftUITreeSpec)
    case error(String)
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
    modules: [RuntimeModule]
  ) -> some WidgetConfiguration {
    WidgetHost.shared.configure(modules: modules)
    let color = background.map { Color(nitroColor: $0) } ?? Color(uiColor: .systemBackground)
    return StaticConfiguration(kind: kind, provider: NitroTimelineProvider(kind: kind)) { entry in
      NitroWidgetEntryView(entry: entry, background: color)
    }
    .configurationDisplayName(displayName)
    .description(description)
    .supportedFamilies(families)
  }
}

struct NitroTimelineProvider: TimelineProvider {
  let kind: String

  func placeholder(in context: Context) -> NitroWidgetEntry {
    let widgetContext = WidgetContext(context)
    let content = onMainActor { () -> NitroWidgetEntry.Content in
      do {
        try WidgetHost.shared.loadIfNeeded()
        return .tree(try WidgetProviders.placeholder(kind: kind, context: widgetContext))
      } catch {
        return .error(String(describing: error))
      }
    }
    return NitroWidgetEntry(date: .now, content: content)
  }

  func getSnapshot(in context: Context, completion: @escaping (NitroWidgetEntry) -> Void) {
    if context.isPreview {
      completion(placeholder(in: context))
      return
    }
    let widgetContext = WidgetContext(context)
    Task { @MainActor in
      do {
        try WidgetHost.shared.loadIfNeeded()
        let timeline = try await WidgetProviders.timeline(kind: kind, context: widgetContext)
        guard let first = timeline.entries.first else {
          completion(NitroWidgetEntry(date: .now, content: .error("The \(kind) timeline has no entries.")))
          return
        }
        completion(NitroWidgetEntry(date: .now, content: .tree(first.view)))
      } catch {
        completion(NitroWidgetEntry(date: .now, content: .error(String(describing: error))))
      }
    }
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<NitroWidgetEntry>) -> Void) {
    let widgetContext = WidgetContext(context)
    Task { @MainActor in
      do {
        try WidgetHost.shared.loadIfNeeded()
        let timeline = try await WidgetProviders.timeline(kind: kind, context: widgetContext)
        let entries = timeline.entries.map { NitroWidgetEntry(date: Date(milliseconds: $0.date), content: .tree($0.view)) }
        completion(Timeline(entries: entries, policy: TimelineReloadPolicy(timeline)))
      } catch {
        // Ask again later rather than leaving a stale widget on screen.
        let entry = NitroWidgetEntry(date: .now, content: .error(String(describing: error)))
        completion(Timeline(entries: [entry], policy: .after(.now.addingTimeInterval(15 * 60))))
      }
    }
  }
}

/// WidgetKit asks for placeholders synchronously, on a thread of its choice.
/// JavaScript runs on the main thread, so wait for it there.
private func onMainActor<T>(_ body: @MainActor () -> T) -> T {
  if Thread.isMainThread {
    return MainActor.assumeIsolated(body)
  }
  return DispatchQueue.main.sync { MainActor.assumeIsolated(body) }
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
  init(_ context: TimelineProviderContext) {
    self.init(
      family: NitroWidgets.WidgetFamily(context.family),
      size: WidgetSize(width: context.displaySize.width, height: context.displaySize.height),
      isPreview: context.isPreview
    )
  }
}

extension NitroWidgets.WidgetFamily {
  init(_ family: WidgetKit.WidgetFamily) {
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

struct NitroWidgetEntryView: View {
  let entry: NitroWidgetEntry
  let background: Color
  @Environment(\.widgetFamily) private var family

  var body: some View {
    Group {
      switch entry.content {
      case .tree(let tree):
        SwiftUITreeView(tree: tree)
      case .error(let message):
        Text(message)
          .font(.system(size: 9, design: .monospaced))
          .foregroundStyle(.red)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      }
    }
    .widgetBackground(background, family: family)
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
  func widgetBackground(_ color: Color, family: WidgetKit.WidgetFamily) -> some View {
    if #available(iOS 17.0, *) {
      self.containerBackground(color, for: .widget)
    } else if family.isAccessory {
      // Lock Screen widgets have no background or margins.
      self
    } else {
      // iOS 16 adds no margins, and a background only covers the view it is applied to.
      self
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .padding()
        .background(color)
    }
  }
}
