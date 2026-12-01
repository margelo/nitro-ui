internal import Foundation
internal import NitroModules
internal import os

/// Collects a response body in the chunks URLSession delivers, as react-native-nitro-fetch does,
/// instead of reading `URLSession.AsyncBytes` one byte at a time. Unlike `URLSession.data(for:)`,
/// `start` returns the response when its head arrives, so fetch still resolves before the body.
final class ResponseBodyDelegate: NetworkingTaskDelegate, URLSessionDataDelegate {
  typealias ChunkReader = @Sendable (Result<Data?, Error>) -> Void

  private struct State {
    var head: CheckedContinuation<URLResponse, Error>?
    var body = Data()
    var result: Result<Data, Error>?
    var readers: [CheckedContinuation<Data, Error>] = []
    var buffered = false
    var streaming = false
    var chunkReader: ChunkReader?
    var suspended: URLSessionDataTask?
  }

  /// Streaming suspends the task once this much is waiting for JavaScript.
  private static let streamBufferLimit = 1024 * 1024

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
        let result = state.withLock { state -> Result<Data, Error>? in
          if state.streaming { return .failure(RuntimeError("The response body is being streamed.")) }
          state.buffered = true
          if state.result == nil { state.readers.append(continuation) }
          return state.result
        }
        if let result { continuation.resume(with: result) }
      }
    }
  }

  /// The bytes received since the previous call, or `nil` once the body ends. Streamed bytes are not retained.
  func readChunk(_ reply: @escaping ChunkReader) {
    let result = state.withLock { state -> Result<Data?, Error>? in
      if state.buffered { return .failure(RuntimeError("The response body has already been read.")) }
      if !state.streaming, case .success = state.result { state.result = .success(Data()) }
      state.streaming = true
      if state.chunkReader != nil { return .failure(RuntimeError("The response body is already being read.")) }
      if !state.body.isEmpty {
        state.suspended?.resume()
        state.suspended = nil
        defer { state.body = Data() }
        return .success(state.body)
      }
      switch state.result {
      case .failure(let error): return .failure(error)
      case .success: return .success(nil)
      case nil:
        state.chunkReader = reply
        return nil
      }
    }
    if let result { reply(result) }
  }

  var isStreaming: Bool {
    state.withLock { $0.streaming }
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
    let reader = state.withLock { state in
      guard let reader = state.chunkReader else {
        state.body.append(data)
        if state.streaming && state.suspended == nil && state.body.count >= Self.streamBufferLimit {
          // Suspends under the lock so a concurrent readChunk cannot resume it first.
          dataTask.suspend()
          state.suspended = dataTask
        }
        return nil as ChunkReader?
      }
      state.chunkReader = nil
      return reader
    }
    reader?(.success(data))
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    let (head, readers, chunkReader, result) = state.withLock { state in
      let body = state.streaming ? Data() : state.body
      let result: Result<Data, Error> = error.map { .failure($0) } ?? .success(body)
      let finished = (state.head, state.readers, state.chunkReader, result)
      state.head = nil
      state.readers = []
      state.chunkReader = nil
      state.suspended = nil
      state.result = result
      return finished
    }
    // A task that completes without a head failed before its response arrived.
    head?.resume(throwing: error ?? URLError(.badServerResponse))
    for reader in readers { reader.resume(with: result) }
    chunkReader?(result.map { _ -> Data? in nil })
  }
}
