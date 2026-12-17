import Foundation
internal import NitroModules

/// Serves one Control Center control kind. The widget extension's JavaScript creates one per control.
final class HybridControlProvider: HybridControlProviderSpec {
  typealias StateFunc = any Callback<([String: String]), any Promise<ControlState>>
  typealias PerformFunc = any Callback<(Bool?, [String: String]), any Promise<Void>>

  let kind: String
  private let stateCallback: StateFunc
  private let performCallback: PerformFunc

  init(kind: String, state: StateFunc, perform: PerformFunc) throws {
    self.kind = kind
    self.stateCallback = state
    self.performCallback = perform
    try super.init()
    // JavaScript runs on the main thread, so its constructor calls arrive there.
    MainActor.assumeIsolated {
      ControlProviders.providers[kind] = self
    }
  }

  @MainActor
  fileprivate func state(configuration: [String: String]) async throws -> ControlState {
    let promise = try stateCallback.callSync(configuration)
    return try await promise.await()
  }

  @MainActor
  fileprivate func perform(value: Bool?, configuration: [String: String]) async throws {
    let promise = try performCallback.callSync(value, configuration)
    try await promise.await()
  }

  func dispose() {
    if Thread.isMainThread {
      MainActor.assumeIsolated {
        if ControlProviders.providers[kind] === self {
          ControlProviders.providers.removeValue(forKey: kind)
        }
      }
    } else {
      let kind = self.kind
      Task { @MainActor [weak self] in
        guard let self else { return }
        if ControlProviders.providers[kind] === self {
          ControlProviders.providers.removeValue(forKey: kind)
        }
      }
    }
  }
}

/// What a control shows, as Swift reads it from `ControlState`.
package struct ControlSnapshot: Sendable {
  package var isOn: Bool?
  package var title: String?
  package var icon: String?
  package var tint: String?
  package var status: String?
}

/// The control providers JavaScript created in this process, by kind.
@MainActor
package enum ControlProviders {
  fileprivate static var providers: [String: HybridControlProvider] = [:]

  package static func removeAll() {
    providers.removeAll()
  }

  package static func state(kind: String, configuration: [String: String] = [:]) async throws -> ControlSnapshot {
    let state = try await provider(kind).state(configuration: configuration)
    return ControlSnapshot(isOn: state.isOn, title: state.title, icon: state.icon, tint: state.tint, status: state.status)
  }

  package static func perform(kind: String, value: Bool?, configuration: [String: String] = [:]) async throws {
    try await provider(kind).perform(value: value, configuration: configuration)
  }

  private static func provider(_ kind: String) throws -> HybridControlProvider {
    guard let provider = providers[kind] else {
      throw WidgetProviderError(description: "No JavaScript serves the control kind \"\(kind)\". Add a *.control.ts file that declares it.")
    }
    return provider
  }
}
