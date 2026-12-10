public import SwiftUI
internal import WidgetKit
import ActivityKit
internal import NitroUISwiftUI
internal import NitroWidgets
internal import os

/// Draws every Live Activity the app starts. JavaScript renders each from its kind and JSON, so one
/// configuration serves all kinds. The generated widget bundle includes it when the app has activities.
@available(iOS 16.2, *)
public struct NitroLiveActivityWidget: Widget {
  public init() {}

  public var body: some WidgetConfiguration {
    return ActivityConfiguration(for: NitroActivityAttributes.self) { context in
      let rendered = LiveActivityRenderer.render(context)
      LiveActivityRegion(rendered: rendered, tree: rendered.trees?.lockScreen)
        .activityBackgroundTint(rendered.trees?.background.map { Color(nitroColor: $0) })
        .widgetURL(rendered.url)
    } dynamicIsland: { context in
      let rendered = LiveActivityRenderer.render(context)
      let trees = rendered.trees
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) { LiveActivityRegion(rendered: rendered, tree: trees?.expandedLeading) }
        DynamicIslandExpandedRegion(.trailing) { LiveActivityRegion(rendered: rendered, tree: trees?.expandedTrailing) }
        DynamicIslandExpandedRegion(.center) { LiveActivityRegion(rendered: rendered, tree: trees?.expandedCenter) }
        DynamicIslandExpandedRegion(.bottom) { LiveActivityRegion(rendered: rendered, tree: trees?.expandedBottom) }
      } compactLeading: {
        LiveActivityRegion(rendered: rendered, tree: trees?.compactLeading)
      } compactTrailing: {
        LiveActivityRegion(rendered: rendered, tree: trees?.compactTrailing)
      } minimal: {
        LiveActivityRegion(rendered: rendered, tree: trees?.minimal ?? trees?.compactLeading)
      }
      .widgetURL(rendered.url)
      .keylineTint(trees?.keylineTint.map { Color(nitroColor: $0) })
    }
  }
}

/// The trees JavaScript rendered for one activity state, or why it couldn't.
struct RenderedLiveActivity {
  let trees: LiveActivityTrees?
  let error: String?

  var url: URL? {
    trees?.url.flatMap(URL.init(string:))
  }
}

/// Renders activities synchronously, because SwiftUI asks for the views while it draws. Results are
/// cached by state, since iOS draws the same state for several regions and appearances.
@available(iOS 16.2, *)
enum LiveActivityRenderer {
  @MainActor static var cache: [String: RenderedLiveActivity] = [:]
  private static let maxCached = 8

  static func render(_ context: ActivityViewContext<NitroActivityAttributes>) -> RenderedLiveActivity {
    let kind = context.attributes.kind
    let attributes = context.attributes.json
    let state = context.state.json
    let isStale = context.isStale
    let run: @MainActor () -> RenderedLiveActivity = {
      let key = "\(kind)\u{0}\(attributes)\u{0}\(state)\u{0}\(isStale)"
      if let cached = cache[key] { return cached }
      let rendered: RenderedLiveActivity
      do {
        try WidgetHost.shared.loadIfNeeded()
        let trees = try LiveActivityProviders.render(kind: kind, attributes: attributes, state: state, isStale: isStale)
        rendered = RenderedLiveActivity(trees: trees, error: nil)
      } catch {
        widgetLogger.error("The \(kind, privacy: .public) Live Activity failed to render: \(String(describing: error), privacy: .public)")
        rendered = RenderedLiveActivity(trees: nil, error: String(describing: error))
      }
      if rendered.trees != nil {
        if cache.count >= maxCached { cache.removeAll() }
        cache[key] = rendered
      }
      return rendered
    }
    if Thread.isMainThread {
      return MainActor.assumeIsolated(run)
    }
    return DispatchQueue.main.sync { MainActor.assumeIsolated(run) }
  }
}

struct LiveActivityRegion: View {
  let rendered: RenderedLiveActivity
  let tree: (any HybridSwiftUITreeSpec)?

  var body: some View {
    if let tree {
      SwiftUITreeView(tree: tree)
    } else if let error = rendered.error {
      #if DEBUG
      Text(error)
        .font(.system(size: 9, design: .monospaced))
        .foregroundStyle(.red)
      #else
      let _ = error
      EmptyView()
      #endif
    }
  }
}
