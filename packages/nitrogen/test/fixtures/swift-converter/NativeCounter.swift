import NitroModulesAppleSwift

final class NativeCounter: HybridCounterSpec {
  var text: String? = "initial"
  func echo(swiftResult: String) throws -> String { swiftResult }
  func fail() throws { throw RuntimeError("Swift failure") }
}

@_expose(Cxx)
public func createNativeCounter() -> HybridCounterSpec_cxx {
  NativeCounter().getCxxWrapper()
}
