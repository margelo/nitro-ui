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
  public var configurationJSON: String

  public init(isOn: Bool = false, title: String, icon: String, tint: String? = nil, status: String? = nil, configurationJSON: String = "{}") {
    self.isOn = isOn
    self.title = title
    self.icon = icon
    self.tint = tint
    self.status = status
    self.configurationJSON = configurationJSON
  }

  var tintColor: Color? {
    tint.map { Color(nitroColor: $0) }
  }
}

/// Configuration intent protocol for configurable iOS 18+ Control Center controls.
@available(iOS 18.0, *)
public protocol NitroControlIntent: ControlConfigurationIntent {
  var nitroConfiguration: [String: String] { get }
}

/// Reads a static control's state from its JavaScript when iOS draws the control.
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
      return try await NitroControls.state(kind: kind, fallback: fallback, configuration: [:])
    } catch {
      widgetLogger.error("The \(kind, privacy: .public) control failed to read its state: \(String(describing: error), privacy: .public)")
      return fallback
    }
  }
}

/// Reads a configurable control's state from its JavaScript with the user's chosen parameters.
@available(iOS 18.0, *)
public struct NitroAppIntentControlValueProvider<Configuration: NitroControlIntent>: AppIntentControlValueProvider {
  let kind: String
  let fallback: NitroControlValue

  public init(kind: String, fallback: NitroControlValue) {
    self.kind = kind
    self.fallback = fallback
  }

  public func previewValue(configuration: Configuration) -> NitroControlValue {
    var value = fallback
    value.configurationJSON = NitroControls.encodeConfiguration(configuration.nitroConfiguration)
    return value
  }

  public func currentValue(configuration: Configuration) async throws -> NitroControlValue {
    let raw = configuration.nitroConfiguration
    do {
      return try await NitroControls.state(kind: kind, fallback: fallback, configuration: raw)
    } catch {
      widgetLogger.error("The \(kind, privacy: .public) control failed to read its state: \(String(describing: error), privacy: .public)")
      var value = fallback
      value.configurationJSON = NitroControls.encodeConfiguration(raw)
      return value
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

  @MainActor
  public static func configurableButton<Config: NitroControlIntent, Action: AppIntent>(
    kind: String,
    displayName: String,
    fallback: NitroControlValue,
    intent: Config.Type,
    action: @escaping (String) -> Action,
    registerModules: @escaping () -> Void
  ) -> some ControlWidgetConfiguration {
    WidgetHost.shared.configure(registerModules: registerModules)
    return AppIntentControlConfiguration(kind: kind, provider: NitroAppIntentControlValueProvider<Config>(kind: kind, fallback: fallback)) { value in
      ControlWidgetButton(action: action(value.configurationJSON)) {
        Label(value.title, systemImage: value.icon)
      }
      .tint(value.tintColor)
    }
    .displayName(LocalizedStringResource(stringLiteral: displayName))
  }

  @MainActor
  public static func configurableToggle<Config: NitroControlIntent, Action: SetValueIntent>(
    kind: String,
    displayName: String,
    fallback: NitroControlValue,
    intent: Config.Type,
    action: @escaping (String) -> Action,
    registerModules: @escaping () -> Void
  ) -> some ControlWidgetConfiguration where Action.ValueType == Bool {
    WidgetHost.shared.configure(registerModules: registerModules)
    return AppIntentControlConfiguration(kind: kind, provider: NitroAppIntentControlValueProvider<Config>(kind: kind, fallback: fallback)) { value in
      ControlWidgetToggle(isOn: value.isOn, action: action(value.configurationJSON)) {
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
struct NitroControlPushHandler: ControlPushHandler {
  init() {}

  func pushTokensDidChange(controls: [ControlInfo]) {
    let entries: [(id: String, kind: String, token: String)] = controls.compactMap { control in
      guard let tokenData = control.pushInfo?.token else { return nil }
      let hex = tokenData.map { String(format: "%02x", $0) }.joined()
      return (id: control.id, kind: control.kind, token: hex)
    }
    guard !entries.isEmpty else { return }
    ControlPushEvents.record(controls: entries)
  }
}

@available(iOS 18.0, *)
extension ControlWidgetConfiguration {
  @MainActor
  public func nitroDescription(_ description: String) -> some ControlWidgetConfiguration {
    self.description(LocalizedStringResource(stringLiteral: description))
  }

  @MainActor
  public func nitroControlPushHandler() -> some ControlWidgetConfiguration {
    self.pushHandler(NitroControlPushHandler.self)
  }
}

/// Runs controls' JavaScript in the extension's shared runtime.
public enum NitroControls {
  /// How long reading a control's state or running its action gets.
  static let deadline: Duration = .seconds(10)

  static func encodeConfiguration(_ configuration: [String: String]) -> String {
    guard !configuration.isEmpty, let data = try? JSONSerialization.data(withJSONObject: configuration), let json = String(data: data, encoding: .utf8) else {
      return "{}"
    }
    return json
  }

  static func decodeConfiguration(_ json: String?) -> [String: String] {
    guard let json, !json.isEmpty, let data = json.data(using: .utf8) else { return [:] }
    guard let dict = try? JSONSerialization.jsonObject(with: data) as? [String: String] else { return [:] }
    return dict
  }

  @MainActor
  static func state(kind: String, fallback: NitroControlValue, configuration: [String: String] = [:]) async throws -> NitroControlValue {
    let snapshot = try await withDeadline(deadline, kind: kind, what: "control state") {
      try await WidgetHost.shared.track {
        try await ControlProviders.state(kind: kind, configuration: configuration)
      }
    }
    return NitroControlValue(
      isOn: snapshot.isOn ?? fallback.isOn,
      title: snapshot.title ?? fallback.title,
      icon: snapshot.icon ?? fallback.icon,
      tint: snapshot.tint ?? fallback.tint,
      status: snapshot.status ?? fallback.status,
      configurationJSON: encodeConfiguration(configuration)
    )
  }

  /// Runs the control's `perform`, then hands the tap to the app's `Widgets.addActionListener`.
  @MainActor
  public static func perform(kind: String, value: Bool?, configurationJSON: String? = nil) async throws {
    let configuration = decodeConfiguration(configurationJSON)
    let actionJSON: String
    if configuration.isEmpty {
      actionJSON = #"{"name":"perform","payload":null}"#
    } else if let data = try? JSONSerialization.data(withJSONObject: ["name": "perform", "payload": configuration]), let text = String(data: data, encoding: .utf8) {
      actionJSON = text
    } else {
      actionJSON = #"{"name":"perform","payload":null}"#
    }
    defer { WidgetActionEvents.record(kind: kind, action: actionJSON, value: value) }
    try await withDeadline(deadline, kind: kind, what: "control action") {
      try await WidgetHost.shared.track {
        try await ControlProviders.perform(kind: kind, value: value, configuration: configuration)
      }
    }
  }
}
