internal import Dispatch

private final class ResultBox<T>: @unchecked Sendable {
  var result: Result<T, any Error>?
}

// TODO: Remove this once VisionCamera has synchronous `Recorder.status` and `FrameConverter.image(from:)` accessors.
/// Waits on the calling thread for an async VisionCamera operation, for spec members that are synchronous.
/// Callers are the JS thread or a camera queue, never a Swift concurrency thread.
func runBlocking<T>(_ operation: @escaping @Sendable () async throws -> T) throws -> T {
  let semaphore = DispatchSemaphore(value: 0)
  let box = ResultBox<T>()
  Task.detached(priority: .userInitiated) {
    do {
      box.result = .success(try await operation())
    } catch {
      box.result = .failure(error)
    }
    semaphore.signal()
  }
  semaphore.wait()
  guard let result = box.result else {
    preconditionFailure("runBlocking finished without a result.")
  }
  return try result.get()
}
