internal import CxxStdlib
internal import NitroModulesAppleSwift
internal import ReactNitroRuntimeSupportCxx

/// A handle to the standalone runtime that owns a native event callback.
/// Retaining this handle does not keep the JavaScript VM alive after a reload.
public final class JSRuntimeContext {
  private let context: react_nitro.JSRuntimeContext

  private init(context: react_nitro.JSRuntimeContext) {
    self.context = context
  }

  /// Capture while accepting a callback from JavaScript, before it runs later
  /// from a timer, display link, or UIKit event.
  public static func captureCurrent() throws -> JSRuntimeContext {
    let result = react_nitro.JSRuntimeContext.captureCurrent()
    if result.hasError() {
      throw RuntimeError.from(cppError: result.error())
    }
    return JSRuntimeContext(context: result.copyValue())
  }

  /// Execute inline on the runtime's thread. The outermost entry drains jobs,
  /// including when the body throws, before returning to its native caller.
  public func withJSEntry<T>(_ body: () throws -> T) throws -> T {
    let result = context.enter()
    if result.hasError() {
      throw RuntimeError.from(cppError: result.error())
    }
    defer { context.leave() }
    return try body()
  }
}
