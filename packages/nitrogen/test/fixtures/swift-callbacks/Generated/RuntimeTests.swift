import NitroModulesAppleSwift

private struct CustomThrowingCallback: Callback {
  typealias Arguments = Double
  typealias Return = Double
  typealias AsyncResult = Promise_double
  func callSync(_ arguments: Double) throws -> Double {
    throw RuntimeError("custom protocol failure")
  }
  func callAsync(_ arguments: Double) -> AsyncResult { fatalError("Not used") }
  func callAndForget(_ arguments: Double) { fatalError("Not used") }
}

public func customThrowingCallback() -> Callback_double_double {
  CustomThrowingCallback().toCpp()
}
