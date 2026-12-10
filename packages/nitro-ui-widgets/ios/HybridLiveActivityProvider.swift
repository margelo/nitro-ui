import Foundation
internal import NitroModules

/// Renders one Live Activity kind. The widget extension's JavaScript creates one per activity.
final class HybridLiveActivityProvider: HybridLiveActivityProviderSpec {
  typealias RenderFunc = any Callback<(String, String, Bool), LiveActivityTrees>

  let kind: String
  private let renderCallback: RenderFunc

  init(kind: String, render: RenderFunc) throws {
    self.kind = kind
    self.renderCallback = render
    try super.init()
    MainActor.assumeIsolated {
      LiveActivityProviders.providers[kind] = self
    }
  }

  @MainActor
  fileprivate func render(attributes: String, state: String, isStale: Bool) throws -> LiveActivityTrees {
    return try renderCallback.callSync(attributes, state, isStale)
  }
}

/// The Live Activity providers JavaScript created in this process, by kind.
@MainActor
package enum LiveActivityProviders {
  fileprivate static var providers: [String: HybridLiveActivityProvider] = [:]

  package static func removeAll() {
    providers.removeAll()
  }

  package static func render(kind: String, attributes: String, state: String, isStale: Bool) throws -> LiveActivityTrees {
    guard let provider = providers[kind] else {
      throw WidgetProviderError(description: "No JavaScript renders the Live Activity kind \"\(kind)\". Add a *.activity.tsx file that declares it.")
    }
    return try provider.render(attributes: attributes, state: state, isStale: isStale)
  }
}
