import NitroModulesAppleSwift

final class NativeCounter: HybridCounterSpec {
  var text: String? = "initial"
  func echo(swiftResult: String) throws -> String { swiftResult }
  func fail() throws { throw RuntimeError("Swift failure") }
  func promise(value: String) throws -> any Promise<String> { .resolved(with: value) }
  func callback(value: any Callback<(String), String>) throws -> String { value.callSync("callback") }
  func echoObject(value: any HybridCounterSpec) throws -> any HybridCounterSpec { value }
}

@_expose(Cxx)
public func createNativeCounter() -> HybridCounterSpec_cxx {
  NativeCounter().getCxxWrapper()
}
