import Foundation
internal import NitroModules
package import NitroUISwiftUI

/// Serves one widget kind. The widget extension's JavaScript creates one per widget.
final class HybridWidgetProvider: HybridWidgetProviderSpec {
  typealias TimelineFunc = any Callback<(WidgetContext), any Promise<WidgetTimeline>>
  typealias RenderFunc = any Callback<(String, WidgetContext), (any HybridSwiftUITreeSpec)?>
  typealias PlaceholderFunc = any Callback<(WidgetContext), any HybridSwiftUITreeSpec>
  typealias SavedEntriesFunc = any Callback<(WidgetContext), [WidgetTimelineEntry]>
  typealias ActionFunc = any Callback<(String, Bool?), any Promise<Void>>

  let kind: String
  private let timelineCallback: TimelineFunc
  private let renderCallback: RenderFunc
  private let placeholderCallback: PlaceholderFunc
  private let savedEntriesCallback: SavedEntriesFunc
  private let actionCallback: ActionFunc

  init(kind: String, timeline: TimelineFunc, render: RenderFunc, placeholder: PlaceholderFunc, savedEntries: SavedEntriesFunc, action: ActionFunc) throws {
    self.kind = kind
    self.timelineCallback = timeline
    self.renderCallback = render
    self.placeholderCallback = placeholder
    self.savedEntriesCallback = savedEntries
    self.actionCallback = action
    try super.init()
    // JavaScript runs on the main thread, so its constructor calls arrive there.
    MainActor.assumeIsolated {
      WidgetProviders.providers[kind] = self
    }
  }

  @MainActor
  fileprivate func timeline(for context: WidgetContext) async throws -> WidgetTimeline {
    let promise = try timelineCallback.callSync(context)
    return try await promise.await()
  }

  @MainActor
  fileprivate func render(entryId: String, for context: WidgetContext) throws -> (any HybridSwiftUITreeSpec)? {
    return try renderCallback.callSync(entryId, context)
  }

  @MainActor
  fileprivate func perform(action: String, value: Bool?) async throws {
    let promise = try actionCallback.callSync(action, value)
    try await promise.await()
  }

  @MainActor
  fileprivate func placeholder(for context: WidgetContext) throws -> any HybridSwiftUITreeSpec {
    return try placeholderCallback.callSync(context)
  }

  @MainActor
  fileprivate func savedEntries(for context: WidgetContext) throws -> [WidgetTimelineEntry] {
    return try savedEntriesCallback.callSync(context)
  }

  func dispose() {
    if Thread.isMainThread {
      MainActor.assumeIsolated {
        if WidgetProviders.providers[kind] === self {
          WidgetProviders.providers.removeValue(forKey: kind)
        }
      }
    } else {
      let kind = self.kind
      Task { @MainActor [weak self] in
        guard let self else { return }
        if WidgetProviders.providers[kind] === self {
          WidgetProviders.providers.removeValue(forKey: kind)
        }
      }
    }
  }
}

/// The providers JavaScript created in this process, by kind. A provider created
/// again for the same kind, for example after a reload, replaces the previous one.
@MainActor
package enum WidgetProviders {
  fileprivate static var providers: [String: HybridWidgetProvider] = [:]

  /// Drops every provider, before the runtime that owns their callbacks goes away.
  package static func removeAll() {
    providers.removeAll()
  }

  package static func contains(kind: String) -> Bool {
    return providers[kind] != nil
  }

  package static func timeline(kind: String, context: WidgetContext) async throws -> WidgetTimeline {
    return try await provider(kind).timeline(for: context)
  }

  package static func render(kind: String, entryId: String, context: WidgetContext) throws -> (any HybridSwiftUITreeSpec)? {
    return try provider(kind).render(entryId: entryId, for: context)
  }

  package static func perform(kind: String, action: String, value: Bool?) async throws {
    try await provider(kind).perform(action: action, value: value)
  }

  package static func placeholder(kind: String, context: WidgetContext) throws -> any HybridSwiftUITreeSpec {
    return try provider(kind).placeholder(for: context)
  }

  package static func savedEntries(kind: String, context: WidgetContext) throws -> [WidgetTimelineEntry] {
    return try provider(kind).savedEntries(for: context)
  }

  private static func provider(_ kind: String) throws -> HybridWidgetProvider {
    guard let provider = providers[kind] else {
      throw WidgetProviderError(description: "No JavaScript provider is registered for the widget kind \"\(kind)\".")
    }
    return provider
  }
}

package struct WidgetProviderError: Error, CustomStringConvertible {
  package let description: String
}
