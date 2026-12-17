internal import Foundation
public import NitroModules
public import UIKit

public final class HybridWindowScene: HybridWindowSceneSpec {
  public let scene: UIWindowScene
  public let initialURLs: [String]
  private var listeners: [UUID: any Callback<String, Void>] = [:]

  public var windows: [any HybridWindowSpec] {
    return scene.windows.map { HybridWindow(window: $0) }
  }

  public init(scene: UIWindowScene, initialURLs: [String]) {
    self.scene = scene
    self.initialURLs = initialURLs
    // The generated base initializer is empty. Wrapping this UIKit object cannot fail.
    try! super.init()
  }

  public func addOnOpenURLListener(listener: any Callback<String, Void>) throws -> ListenerSubscription {
    let id = UUID()
    listeners[id] = listener
    let remove: any Callback<(), Void> = .native { [weak self] in
      self?.listeners.removeValue(forKey: id)
    }
    return ListenerSubscription(remove: remove)
  }

  public func receiveURL(_ url: String) {
    let current = listeners.values
    for listener in current {
      do {
        try listener.callSync(url)
      } catch {
        UIErrorHandler.report(error)
      }
    }
  }

  public func dispose() {
    listeners.removeAll()
  }
}
