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
      LiveActivityLockScreenView(context: context)
    } dynamicIsland: { context in
      let rendered = LiveActivityRenderer.render(context, family: .medium, isLuminanceReduced: false)
      let trees = rendered.trees
      let kind = context.attributes.kind
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) { LiveActivityRegion(rendered: rendered, tree: trees?.expandedLeading, kind: kind) }
        DynamicIslandExpandedRegion(.trailing) { LiveActivityRegion(rendered: rendered, tree: trees?.expandedTrailing, kind: kind) }
        DynamicIslandExpandedRegion(.center) { LiveActivityRegion(rendered: rendered, tree: trees?.expandedCenter, kind: kind) }
        DynamicIslandExpandedRegion(.bottom) { LiveActivityRegion(rendered: rendered, tree: trees?.expandedBottom, kind: kind) }
      } compactLeading: {
        LiveActivityRegion(rendered: rendered, tree: trees?.compactLeading, kind: kind)
      } compactTrailing: {
        LiveActivityRegion(rendered: rendered, tree: trees?.compactTrailing, kind: kind)
      } minimal: {
        LiveActivityRegion(rendered: rendered, tree: trees?.minimal ?? trees?.compactLeading, kind: kind)
      }
      .widgetURL(rendered.url)
      .keylineTint(trees?.keylineTint.map { Color(nitroColor: $0) })
    }
    .nitroSupplementalActivityFamilies()
  }
}

@available(iOS 16.2, *)
private struct LiveActivityLockScreenView: View {
  let context: ActivityViewContext<NitroActivityAttributes>
  @Environment(\.isLuminanceReduced) private var isLuminanceReduced

  var body: some View {
    if #available(iOS 18.0, *) {
      LiveActivityFamilyLockScreenView(context: context, isLuminanceReduced: isLuminanceReduced)
    } else {
      let rendered = LiveActivityRenderer.render(context, family: .medium, isLuminanceReduced: isLuminanceReduced)
      LiveActivityRegion(rendered: rendered, tree: rendered.trees?.lockScreen, kind: context.attributes.kind)
        .activityBackgroundTint(rendered.trees?.background.map { Color(nitroColor: $0) })
        .activitySystemActionForegroundColor(rendered.trees?.systemActionForegroundColor.map { Color(nitroColor: $0) })
        .widgetURL(rendered.url)
    }
  }
}

@available(iOS 18.0, *)
private struct LiveActivityFamilyLockScreenView: View {
  let context: ActivityViewContext<NitroActivityAttributes>
  let isLuminanceReduced: Bool
  @Environment(\.activityFamily) private var activityFamily

  var body: some View {
    let family: LiveActivityFamily = activityFamily == .small ? .small : .medium
    let rendered = LiveActivityRenderer.render(context, family: family, isLuminanceReduced: isLuminanceReduced)
    LiveActivityRegion(rendered: rendered, tree: rendered.trees?.lockScreen, kind: context.attributes.kind)
      .activityBackgroundTint(rendered.trees?.background.map { Color(nitroColor: $0) })
      .activitySystemActionForegroundColor(rendered.trees?.systemActionForegroundColor.map { Color(nitroColor: $0) })
      .widgetURL(rendered.url)
  }
}

extension WidgetConfiguration {
  @MainActor
  func nitroSupplementalActivityFamilies() -> some WidgetConfiguration {
    if #available(iOS 18.0, *) {
      return self.supplementalActivityFamilies([.small])
    }
    return self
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

  static func render(_ context: ActivityViewContext<NitroActivityAttributes>, family: LiveActivityFamily, isLuminanceReduced: Bool) -> RenderedLiveActivity {
    let kind = context.attributes.kind
    let attributes = context.attributes.json
    let state = context.state.json
    let isStale = context.isStale
    let run: @MainActor () -> RenderedLiveActivity = {
      let key = "\(kind)\u{0}\(attributes)\u{0}\(state)\u{0}\(isStale)\u{0}\(family.stringValue)\u{0}\(isLuminanceReduced)"
      if let cached = cache[key] { return cached }
      let rendered: RenderedLiveActivity
      do {
        try WidgetHost.shared.loadIfNeeded()
        let trees = try LiveActivityProviders.render(
          kind: kind,
          attributes: attributes,
          state: state,
          isStale: isStale,
          family: family,
          isLuminanceReduced: isLuminanceReduced
        )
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
  let kind: String

  var body: some View {
    Group {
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
    .environment(\.nitroControlActions, NitroWidgetActions.controls(kind: kind))
  }
}
