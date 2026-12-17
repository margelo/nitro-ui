// Test double for the NitroUIAppWidgets module. New public API from this PR is appended verbatim from
// packages/nitro-ui-widgets/extension/NitroWidgetConfiguration.swift by run.sh.
import Foundation
import SwiftUI
import WidgetKit
import AppIntents
import CoreLocation
import UniformTypeIdentifiers

public func registerModules() {}

struct StubEntry: TimelineEntry { let date: Date }

struct StubProvider: TimelineProvider {
  func placeholder(in context: Context) -> StubEntry { StubEntry(date: Date()) }
  func getSnapshot(in context: Context, completion: @escaping (StubEntry) -> Void) { completion(StubEntry(date: Date())) }
  func getTimeline(in context: Context, completion: @escaping (Timeline<StubEntry>) -> Void) { completion(Timeline(entries: [], policy: .never)) }
}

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
    registerModules: @escaping () -> Void
  ) -> some WidgetConfiguration {
    return StaticConfiguration(kind: kind, provider: StubProvider()) { _ in Text("x") }
      .configurationDisplayName(displayName)
      .description(description)
      .supportedFamilies(families)
      .containerBackgroundRemovable(containerBackgroundRemovable)
  }
}

@available(iOS 17.0, *)
struct StubIntentProvider<Intent: NitroWidgetIntent>: AppIntentTimelineProvider {
  func placeholder(in context: Context) -> StubEntry { StubEntry(date: Date()) }
  func snapshot(for configuration: Intent, in context: Context) async -> StubEntry { StubEntry(date: Date()) }
  func timeline(for configuration: Intent, in context: Context) async -> Timeline<StubEntry> { Timeline(entries: [], policy: .never) }
  func recommendations() -> [AppIntentRecommendation<Intent>] { return Intent.nitroRecommendations }
}

extension NitroWidgetConfiguration {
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
    registerModules: @escaping () -> Void
  ) -> some WidgetConfiguration {
    return AppIntentConfiguration(kind: kind, intent: intent, provider: StubIntentProvider<Intent>()) { _ in Text("x") }
      .configurationDisplayName(displayName)
      .description(description)
      .supportedFamilies(families)
      .containerBackgroundRemovable(containerBackgroundRemovable)
  }
}

public enum NitroWidgetHost {
  @MainActor public static func configure(registerModules: @escaping () -> Void) {}
}

public enum NitroWidgetActions {
  public typealias ButtonView = (_ kind: String, _ action: String, _ label: AnyView) -> AnyView
  public typealias ToggleView = (_ kind: String, _ action: String, _ isOn: Bool, _ label: AnyView) -> AnyView
  @MainActor public static func install(registerModules: @escaping () -> Void, button: @escaping ButtonView, toggle: @escaping ToggleView) {}
  @MainActor public static func perform(kind: String, action: String, value: Bool?) async throws {}
}

struct NitroWidgetFamilyStub { init(_ family: WidgetKit.WidgetFamily) {} }
enum WidgetPushEvents {
  static func record(tokenHex: String, widgets: [(kind: String, family: NitroWidgetFamilyStub)]) {}
}

// ---- verbatim from NitroWidgetConfiguration.swift (head) below ----
