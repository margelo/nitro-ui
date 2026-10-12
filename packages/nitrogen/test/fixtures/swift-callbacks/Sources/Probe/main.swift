import CallbackTests
import CallbackTestsAppleCxx
import NitroModulesAppleSwift

var checks = 0
@MainActor
func expectError(_ expected: String, _ operation: () throws -> Void) {
  do {
    try operation()
    fatalError("Expected \(expected)")
  } catch let error as RuntimeError {
    precondition(error.message.contains(expected), "Unexpected error: \(error)")
    checks += 1
  } catch {
    fatalError("Unexpected error type: \(error)")
  }
}
@MainActor
func expectEqual<T: Equatable>(_ actual: T, _ expected: T) {
  precondition(actual == expected)
  checks += 1
}

let nativeVoid: Callback_void = .native {}
try nativeVoid.callSync()
try nativeVoid.callSync(())
checks += 2
let swiftVoidFailure: Callback_void = .native { throw RuntimeError("Swift void failure") }
expectError("Swift void failure") { try swiftVoidFailure.callSync() }
expectError("JS void failure") { try CallbackProbe.makeThrowingVoidCallback().callSync() }

let nativeNumber: Callback_double_double = .native { value in value * 3 }
expectEqual(try nativeNumber.callSync(7), 21)
expectEqual(try CallbackProbe.makeSuccessfulNumberCallback().callSync(7), 14)
let swiftNumberFailure: Callback_double_double = .native { _ in
  throw RuntimeError("Swift number failure")
}
expectError("Swift number failure") { _ = try swiftNumberFailure.callSync(1) }
expectError("JS number failure") { _ = try CallbackProbe.makeThrowingNumberCallback().callSync(1) }
expectError("custom protocol failure") { _ = try customThrowingCallback().callSync(1) }

var stringVoidArgument = ""
let nativeStringVoid: Callback_void_swift__String = .native { stringVoidArgument = $0 }
try nativeStringVoid.callSync("hello")
expectEqual(stringVoidArgument, "hello")
let swiftStringVoidFailure: Callback_void_swift__String = .native { _ in
  throw RuntimeError("Swift string void failure")
}
expectError("Swift string void failure") { try swiftStringVoidFailure.callSync("hello") }

let nativeStringLength: Callback_double_swift__String = .native { Double($0.count) }
expectEqual(try nativeStringLength.callSync("hello"), 5)
let swiftStringNumberFailure: Callback_double_swift__String = .native { _ in
  throw RuntimeError("Swift string number failure")
}
expectError("Swift string number failure") { _ = try swiftStringNumberFailure.callSync("hello") }

let nativeString: Callback_swift__String = .native { "hello" }
expectEqual(try nativeString.callSync(), "hello")
let swiftNoArgumentStringFailure: Callback_swift__String = .native {
  throw RuntimeError("Swift no argument string failure")
}
expectError("Swift no argument string failure") { _ = try swiftNoArgumentStringFailure.callSync() }

let nativeStringEcho: Callback_swift__String_swift__String = .native { $0 + "!" }
let swiftStringFailure: Callback_swift__String_swift__String = .native { _ in
  throw RuntimeError("Swift string failure")
}
let jsStringFailure = CallbackProbe.makeThrowingStringCallback()
for i in 0..<1000 {
  let value = "hello \(i)"
  expectEqual(try nativeStringEcho.callSync(value), value + "!")
  expectError("Swift string failure") { _ = try swiftStringFailure.callSync(value) }
  expectError("JS string failure") { _ = try jsStringFailure.callSync(value) }
}

let multiple: Callback_swift__String_swift__String_double_swift__String = .native {
  prefix, value, suffix in
  "\(prefix)\(Int(value))\(suffix)"
}
expectEqual(try multiple.callSync("a", 2, "b"), "a2b")
expectEqual(try multiple.callSync(("a", 3, "b")), "a3b")
let multipleFailure: Callback_swift__String_swift__String_double_swift__String = .native {
  _, _, _ in throw RuntimeError("multiple failure")
}
expectError("multiple failure") { _ = try multipleFailure.callSync("a", 2, "b") }
@MainActor
func expectAsyncError(_ expected: String, _ operation: () async throws -> Void) async {
  do {
    try await operation()
    fatalError("Expected \(expected)")
  } catch let error as RuntimeError {
    precondition(error.message.contains(expected), "Unexpected error: \(error)")
    checks += 1
  } catch {
    fatalError("Unexpected error type: \(error)")
  }
}

await expectAsyncError("Swift void failure") {
  let promise: Promise_void = swiftVoidFailure.callAsync()
  try await promise.await()
}
await expectAsyncError("Swift number failure") {
  let promise: Promise_double = swiftNumberFailure.callAsync(1)
  _ = try await promise.await()
}
await expectAsyncError("Swift string failure") {
  let promise: Promise_swift__String = swiftStringFailure.callAsync("hello")
  _ = try await promise.await()
}
await expectAsyncError("custom protocol failure") {
  let promise: Promise_double = customThrowingCallback().callAsync(1)
  _ = try await promise.await()
}
let successPromise: Promise_double = nativeNumber.callAsync(7)
expectEqual(try await successPromise.await(), 21)
swiftVoidFailure.callAndForget()
swiftNumberFailure.callAndForget(1)
swiftStringFailure.callAndForget("hello")
checks += 3
print("Passed \(checks) Swift/C++ callback checks")
