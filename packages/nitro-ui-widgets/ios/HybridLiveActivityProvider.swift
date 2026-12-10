import Foundation
internal import NitroModules

/// Renders one Live Activity kind. The widget extension's JavaScript creates one per activity.
final class HybridLiveActivityProvider: HybridLiveActivityProviderSpec {
  typealias RenderFunc = any Callback<(String, String, Bool, LiveActivityFamily, Bool), LiveActivityTrees>
  typealias ActionFunc = any Callback<(String, Bool?), any Promise<Void>>

  let kind: String
  private let renderCallback: RenderFunc
  private let actionCallback: ActionFunc

  init(kind: String, render: RenderFunc, action: ActionFunc) throws {
    self.kind = kind
    self.renderCallback = render
    self.actionCallback = action
    try super.init()
    MainActor.assumeIsolated {
      LiveActivityProviders.providers[kind] = self
    }
  }

  @MainActor
  fileprivate func render(attributes: String, state: String, isStale: Bool, family: LiveActivityFamily, isLuminanceReduced: Bool) throws -> LiveActivityTrees {
    return try renderCallback.callSync(attributes, state, isStale, family, isLuminanceReduced)
  }

  @MainActor
  fileprivate func perform(action: String, value: Bool?) async throws {
    let promise = try actionCallback.callSync(action, value)
    try await promise.await()
  }
}

/// The Live Activity providers JavaScript created in this process, by kind.
@MainActor
package enum LiveActivityProviders {
  fileprivate static var providers: [String: HybridLiveActivityProvider] = [:]

  package static func removeAll() {
    providers.removeAll()
  }

  package static func hasProvider(kind: String) -> Bool {
    return providers[kind] != nil
  }

  package static func render(kind: String, attributes: String, state: String, isStale: Bool, family: LiveActivityFamily, isLuminanceReduced: Bool) throws -> LiveActivityTrees {
    guard let provider = providers[kind] else {
      throw WidgetProviderError(description: "No JavaScript renders the Live Activity kind \"\(kind)\". Add a *.activity.tsx file that declares it.")
    }
    return try provider.render(attributes: attributes, state: state, isStale: isStale, family: family, isLuminanceReduced: isLuminanceReduced)
  }

  package static func perform(kind: String, action: String, value: Bool?) async throws {
    guard let provider = providers[kind] else {
      throw WidgetProviderError(description: "No JavaScript renders the Live Activity kind \"\(kind)\".")
    }
    try await provider.perform(action: action, value: value)
  }
}
