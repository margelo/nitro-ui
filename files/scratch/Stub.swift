// Test double for the NitroUIAppWidgets product, with the public signatures of NitroWidgetConfiguration.swift at head.
@_exported import SwiftUI
@_exported import WidgetKit
@_exported import AppIntents

public struct RuntimeModule: Sendable { public init() {} }

public enum NitroUIAppWidgets {
  public static var modules: [RuntimeModule] { return [] }
}

@available(iOS 17.0, *)
public protocol NitroWidgetIntent: WidgetConfigurationIntent {
  var nitroConfiguration: [String: String] { get }
}

public enum NitroWidgetParameterOptions {
  public static func options(kind: String, parameter: String) -> [(value: String, title: String)] {
    return []
  }
}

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
    EmptyWidgetConfiguration()
  }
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
    intent: Intent.Type,
    modules: [RuntimeModule]
  ) -> some WidgetConfiguration {
    EmptyWidgetConfiguration()
  }
}
