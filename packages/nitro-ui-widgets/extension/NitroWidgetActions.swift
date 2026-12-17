public import SwiftUI
public import NitroUIRuntimeCore
internal import NitroUISwiftUI
internal import NitroWidgets

/// Runs the actions of widget `Button`s and `Toggle`s. The intents that WidgetKit performs are generated
/// into the extension's own sources, because Xcode reads App Intent metadata only from there, and they
/// install the views that perform them here.
public enum NitroWidgetActions {
  public typealias ButtonView = (_ kind: String, _ action: String, _ label: AnyView) -> AnyView
  public typealias ToggleView = (_ kind: String, _ action: String, _ isOn: Bool, _ label: AnyView) -> AnyView

  /// How long an action gets. WidgetKit reloads the widget's timeline once it returns.
  static let deadline: Duration = .seconds(10)

  @MainActor private static var views: (button: ButtonView, toggle: ToggleView)?

  /// Installs the views that wrap a control's label in `Button(intent:)` and `Toggle(isOn:intent:)`.
  /// Before iOS 17 nothing is installed, and controls draw only their labels.
  @MainActor
  public static func install(modules: [RuntimeModule], button: @escaping ButtonView, toggle: @escaping ToggleView) {
    WidgetHost.shared.configure(modules: modules)
    views = (button: button, toggle: toggle)
  }

  @MainActor
  static func controls(kind: String) -> SwiftUIControlActions? {
    guard let views else { return nil }
    return SwiftUIControlActions(
      button: { action, label in views.button(kind, action, label) },
      toggle: { action, isOn, label in views.toggle(kind, action, isOn, label) }
    )
  }

  /// Runs the action in the widget's or Live Activity's JavaScript, then hands it to the app's `Widgets.addActionListener`.
  @MainActor
  public static func perform(kind: String, action: String, value: Bool?) async throws {
    // The app hears about the action even if the widget's handler fails.
    defer { WidgetActionEvents.record(kind: kind, action: action, value: value) }
    try await withDeadline(deadline, kind: kind, what: "action") {
      try await WidgetHost.shared.track {
        if LiveActivityProviders.hasProvider(kind: kind) {
          try await LiveActivityProviders.perform(kind: kind, action: action, value: value)
        } else {
          try await WidgetProviders.perform(kind: kind, action: action, value: value)
        }
      }
    }
  }
}
