import Foundation
import NitroUIRuntimeCore
import NitroUIRuntimeNetworking
import XCTest

@MainActor
final class JSRuntimeTests: XCTestCase {
  func testRunsCoreGlobalsWithoutModules() async throws {
    let runtime = JSRuntime(modules: [])
    try runBundle("core", in: runtime)
    let result = try await waitForResult(in: runtime)
    XCTAssertEqual(result, "https://example.com/path fetch: false animation frames: false")
  }

  /// Registration is process-wide, so both halves have to run in this order in one test.
  func testNetworkingNeedsItsModule() async throws {
    let core = JSRuntime(modules: [])
    try runBundle("networking", in: core)
    let failure = try await waitForResult(in: core)
    XCTAssertTrue(failure.contains("\"networking.Networking\" is not registered"), failure)

    let networking = JSRuntime(modules: [.networking])
    try runBundle("networking", in: networking)
    let result = try await waitForResult(in: networking)
    XCTAssertTrue(result.hasPrefix("animation frames: false, "), result)
    XCTAssertTrue(result.contains("Could not connect to the server"), result)
  }

  func testRegistersCustomModulesForEachRuntime() {
    var registrations = 0
    let module = RuntimeModule { registrations += 1 }
    _ = JSRuntime(modules: [module])
    _ = JSRuntime(modules: [module, .networking])
    XCTAssertEqual(registrations, 2)
  }

  private func runBundle(_ name: String, in runtime: JSRuntime) throws {
    let file = Bundle.module.bundleURL.appendingPathComponent("Bundles/\(name).js")
    _ = try runtime.runJavaScript(fromFileURL: file, sourceURL: file)
  }

  private func waitForResult(in runtime: JSRuntime) async throws -> String {
    let file = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).js")
    try "globalThis.result".write(to: file, atomically: true, encoding: .utf8)
    defer { try? FileManager.default.removeItem(at: file) }
    for _ in 0..<500 {
      let result = try runtime.runJavaScript(fromFileURL: file, sourceURL: file)
      if result != "pending" { return result }
      try await Task.sleep(for: .milliseconds(10))
    }
    return "pending"
  }
}
