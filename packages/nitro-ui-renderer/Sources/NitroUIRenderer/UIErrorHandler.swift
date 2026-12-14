internal import Foundation
internal import NitroModules
internal import NitroModulesCxx

/// Reports errors from UI callbacks that cannot propagate errors to their callers.
public enum UIErrorHandler {
  private static let lock = NSLock()
  private static var observer: (@Sendable (any Error) -> Void)?

  /// Installs or clears an observer notified whenever a UI callback error is reported.
  public static func setObserver(_ observer: (@Sendable (any Error) -> Void)?) {
    lock.lock()
    Self.observer = observer
    lock.unlock()
  }

  /// Forwards the error to the global error handler without throwing.
  public static func report(_ error: any Error) {
    lock.lock()
    let currentObserver = Self.observer
    lock.unlock()
    currentObserver?(error)
    let cppError = error.toCpp()
    margelo.nitro.GlobalErrorHandler.reportError(.uiCallback, cppError)
  }
}
