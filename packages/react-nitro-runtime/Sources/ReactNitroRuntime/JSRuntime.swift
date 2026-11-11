internal import CxxStdlib
public import Foundation
internal import NitroModules
internal import ReactNitroRuntimeCxx

/// A Hermes runtime with Nitro and the core and renderer HybridObjects installed.
/// JavaScript runs on the main thread so it can call UIKit synchronously.
@MainActor
public final class JSRuntime {
  private var runtime: margelo.nitro.runtime.JSRuntime
  private let bundle: Bundle

  /// Creates a runtime that resolves JavaScript files relative to the given bundle.
  public init(bundle: Bundle = .main) {
    self.bundle = bundle
    self.runtime = margelo.nitro.runtime.JSRuntime()
  }

  // Destroy the C++ runtime on the same thread as its dispatcher and JS entries.
  isolated deinit {}

  /// Queues a full garbage collection on the main thread, blocking it during collection.
  public func handleMemoryPressure() {
    self.runtime.handleMemoryPressure()
  }

  /// Prepares a bundle resource for later execution, throwing on loading or parsing errors.
  public func prepareJavaScript(fromFile path: String) throws -> PreparedJavaScript {
    let resolvedPath = resolveFilePath(path)
    let result = self.runtime.prepareJavaScriptFromFile(std.string(resolvedPath))
    if result.hasError() {
      throw RuntimeError.from(cppError: result.error())
    }
    return PreparedJavaScript(value: result.copyValue())
  }

  /// Executes prepared JavaScript and returns its stringified result.
  public func runPreparedJavaScript(preparedJavaScript: PreparedJavaScript) throws -> String {
    let result = self.runtime.runPreparedJavaScript(preparedJavaScript.value)
    if result.hasError() {
      throw RuntimeError.from(cppError: result.error())
    }
    return String(result.copyValue())
  }

  /// Executes a bundle resource and returns its stringified result.
  public func runJavaScript(fromFile path: String) throws -> String {
    let resolvedPath = resolveFilePath(path)
    let result = self.runtime.runJavaScriptFromFile(std.string(resolvedPath))
    if result.hasError() {
      throw RuntimeError.from(cppError: result.error())
    }
    return String(result.copyValue())
  }

  /// Executes a local JavaScript file and uses the source URL in stack traces.
  public func runJavaScript(fromFileURL fileURL: URL, sourceURL: URL) throws -> String {
    guard fileURL.isFileURL else { throw URLError(.badURL) }
    let result = self.runtime.runJavaScriptFromFile(std.string(fileURL.path), std.string(sourceURL.absoluteString))
    if result.hasError() {
      throw RuntimeError.from(cppError: result.error())
    }
    return String(result.copyValue())
  }

  private func resolveFilePath(_ path: String) -> String {
    return bundle.bundleURL.appendingPathComponent(path).path
  }
}
