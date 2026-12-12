internal import CxxStdlib
public import Foundation
internal import NitroModules
internal import NitroUIRuntimeCoreCxx

/// A Hermes runtime with Nitro and the core HybridObjects, but no networking or UI.
/// Processes without a window, such as widget extensions, host it.
/// JavaScript runs on the main thread, like in `JSRuntime`.
@MainActor
public final class HeadlessJSRuntime {
  private var runtime: margelo.nitro.runtime.JSRuntime

  /// Register the process's other Nitro modules before creating the runtime.
  public init() {
    self.runtime = margelo.nitro.runtime.makeHeadlessRuntime()
  }

  // Destroy the C++ runtime on the same thread as its dispatcher and JS entries.
  isolated deinit {}

  /// Queues a full garbage collection on the main thread, blocking it during collection.
  public func handleMemoryPressure() {
    self.runtime.handleMemoryPressure()
  }

  /// Executes a local JavaScript or Hermes bytecode file and uses the source URL in stack traces.
  public func runJavaScript(fromFileURL fileURL: URL, sourceURL: URL) throws {
    guard fileURL.isFileURL else { throw URLError(.badURL) }
    let result = self.runtime.runJavaScriptFromFile(std.string(fileURL.path), std.string(sourceURL.absoluteString))
    if result.hasError() {
      throw RuntimeError.from(cppError: result.error())
    }
  }
}
