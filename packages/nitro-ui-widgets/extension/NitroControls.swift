public import AppIntents
public import SwiftUI
public import WidgetKit
internal import Foundation
internal import NitroUISwiftUI
internal import NitroWidgets
internal import os

/// What a Control Center control shows. The generated control declares the fallback, and the
/// control's JavaScript overrides it with its current state.
public struct NitroControlValue: Sendable {
  public var isOn: Bool
  public var title: String
  public var icon: String
  public var tint: String?
  public var status: String?

  public init(isOn: Bool = false, title: String, icon: String, tint: String? = nil, status: String? = nil) {
    self.isOn = isOn
    self.title = title
    self.icon = icon
    self.tint = tint
    self.status = status
  }

  var tintColor: Color? {
    tint.map { Color(nitroColor: $0) }
  }
}

/// Reads a control's state from its JavaScript when iOS draws the control.
@available(iOS 18.0, *)
public struct NitroControlValueProvider: ControlValueProvider {
  let kind: String
  let fallback: NitroControlValue

  public init(kind: String, fallback: NitroControlValue) {
    self.kind = kind
    self.fallback = fallback
  }

  public var previewValue: NitroControlValue { fallback }

  public func currentValue() async throws -> NitroControlValue {
    do {
      return try await NitroControls.state(kind: kind, fallback: fallback)
    } catch {
      widgetLogger.error("The \(kind, privacy: .public) control failed to read its state: \(String(describing: error), privacy: .public)")
      return fallback
    }
  }
}

/// Builds Control Center controls whose state and actions live in the extension's JavaScript. The
/// intents are generated into the extension's own sources, where Xcode reads App Intent metadata.
@available(iOS 18.0, *)
public enum NitroControlConfiguration {
  @MainActor
  public static func button(
    kind: String,
    displayName: String,
    fallback: NitroControlValue,
    action: some AppIntent,
    registerModules: @escaping () -> Void
  ) -> some ControlWidgetConfiguration {
    WidgetHost.shared.configure(registerModules: registerModules)
    return StaticControlConfiguration(kind: kind, provider: NitroControlValueProvider(kind: kind, fallback: fallback)) { value in
      ControlWidgetButton(action: action) {
        Label(value.title, systemImage: value.icon)
      }
      .tint(value.tintColor)
    }
    .displayName(LocalizedStringResource(stringLiteral: displayName))
  }

  @MainActor
  public static func toggle<Intent: SetValueIntent>(
    kind: String,
    displayName: String,
    fallback: NitroControlValue,
    action: Intent,
    registerModules: @escaping () -> Void
  ) -> some ControlWidgetConfiguration where Intent.ValueType == Bool {
    WidgetHost.shared.configure(registerModules: registerModules)
    return StaticControlConfiguration(kind: kind, provider: NitroControlValueProvider(kind: kind, fallback: fallback)) { value in
      ControlWidgetToggle(isOn: value.isOn, action: action) {
        Text(value.title)
      } valueLabel: { isOn in
        Label(value.status ?? (isOn ? "On" : "Off"), systemImage: value.icon)
      }
      .tint(value.tintColor)
    }
    .displayName(LocalizedStringResource(stringLiteral: displayName))
  }
}

@available(iOS 18.0, *)
extension ControlWidgetConfiguration {
  @MainActor
  public func nitroDescription(_ description: String) -> some ControlWidgetConfiguration {
    self.description(LocalizedStringResource(stringLiteral: description))
  }
}

/// Runs controls' JavaScript in the extension's shared runtime.
public enum NitroControls {
  /// How long reading a control's state or running its action gets.
  static let deadline: Duration = .seconds(10)

  @MainActor
  static func state(kind: String, fallback: NitroControlValue) async throws -> NitroControlValue {
    let snapshot = try await withDeadline(deadline, kind: kind, what: "control state") {
      try await WidgetHost.shared.track {
        try await ControlProviders.state(kind: kind)
      }
    }
    return NitroControlValue(
      isOn: snapshot.isOn ?? fallback.isOn,
      title: snapshot.title ?? fallback.title,
      icon: snapshot.icon ?? fallback.icon,
      tint: snapshot.tint ?? fallback.tint,
      status: snapshot.status ?? fallback.status
    )
  }

  /// Runs the control's `perform`, then hands the tap to the app's `Widgets.addActionListener`.
  @MainActor
  public static func perform(kind: String, value: Bool?) async throws {
    defer { WidgetActionEvents.record(kind: kind, action: #"{"name":"perform","payload":null}"#, value: value) }
    try await withDeadline(deadline, kind: kind, what: "control action") {
      try await WidgetHost.shared.track {
        try await ControlProviders.perform(kind: kind, value: value)
      }
    }
  }
}
