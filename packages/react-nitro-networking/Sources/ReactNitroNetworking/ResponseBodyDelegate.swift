internal import Foundation
internal import os

/// Collects a response body in the chunks URLSession delivers, as react-native-nitro-fetch does,
/// instead of reading `URLSession.AsyncBytes` one byte at a time. Unlike `URLSession.data(for:)`,
/// `start` returns the response when its head arrives, so fetch still resolves before the body.
final class ResponseBodyDelegate: NetworkingTaskDelegate, URLSessionDataDelegate {
  private struct State {
    var head: CheckedContinuation<URLResponse, Error>?
    var body = Data()
    var result: Result<Data, Error>?
    var readers: [CheckedContinuation<Data, Error>] = []
  }

  // Callbacks run on the session's delegate queue. Readers meet them under this lock.
  private let state = OSAllocatedUnfairLock(initialState: State())

  /// Starts the task and returns its response once the head arrives.
  func start(_ task: URLSessionDataTask) async throws -> URLResponse {
    task.delegate = self
    return try await withCheckedThrowingContinuation { continuation in
      state.withLock { $0.head = continuation }
      // A fetch that was already cancelled cancels the task here, so this waits for the head first.
      // Only tasks created by the session's async methods report their creation to the delegate.
      cancellation?.attach(task)
      task.resume()
    }
  }

  /// The whole body, once the task has completed.
  var body: Data {
    get async throws {
      try await withCheckedThrowingContinuation { continuation in
        let result = state.withLock { state in
          if state.result == nil { state.readers.append(continuation) }
          return state.result
        }
        if let result { continuation.resume(with: result) }
      }
    }
  }

  func urlSession(
    _ session: URLSession,
    dataTask: URLSessionDataTask,
    didReceive response: URLResponse,
    completionHandler: @escaping (URLSession.ResponseDisposition) -> Void
  ) {
    let head = state.withLock { state in
      let expected = response.expectedContentLength
      if expected > 0 { state.body.reserveCapacity(Int(min(expected, 8 * 1024 * 1024))) }
      defer { state.head = nil }
      return state.head
    }
    completionHandler(.allow)
    head?.resume(returning: response)
  }

  func urlSession(_ session: URLSession, dataTask: URLSessionDataTask, didReceive data: Data) {
    state.withLock { $0.body.append(data) }
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    let (head, readers, result) = state.withLock { state in
      let result: Result<Data, Error> = error.map { .failure($0) } ?? .success(state.body)
      let finished = (state.head, state.readers, result)
      state = State(result: result)
      return finished
    }
    // A task that completes without a head failed before its response arrived.
    head?.resume(throwing: error ?? URLError(.badServerResponse))
    for reader in readers { reader.resume(with: result) }
  }
}
