import NitroModulesAppleSwift

final class NativeCounter: HybridCounterSpec {
  var text: String? = "initial"
  func echo(swiftResult: String) throws -> String { swiftResult }
  func fail() throws { throw RuntimeError("Swift failure") }
  func promise(value: String) throws -> any Promise<String> { .resolved(with: value) }
  func callback(value: any Callback<(String), String>) throws -> String { value.callSync("callback") }
  func echoObject(value: any HybridCounterSpec) throws -> any HybridCounterSpec { value }
  func echoStatus(value: Status) throws -> Status { value }
  func echoRecord(value: Dictionary<String, Double>) throws -> Dictionary<String, Double> { value }
  func echoNativeFields(value: NativeFields) throws -> NativeFields { value }
  func echoVariant(value: Variant_String_Double) throws -> Variant_String_Double { value }
  func bufferVariant(value: Variant_ArrayBuffer_String) throws -> Variant_ArrayBuffer_String { value }
}

@_expose(Cxx)
public func createNativeCounter() -> HybridCounterSpec_cxx {
  NativeCounter().getCxxWrapper()
}
