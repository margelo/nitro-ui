internal import Foundation

final class WebSocketTaskDelegate: NSObject, URLSessionWebSocketDelegate {
  weak var socket: HybridWebSocket?

  func urlSession(
    _ session: URLSession,
    webSocketTask: URLSessionWebSocketTask,
    didOpenWithProtocol protocol: String?
  ) {
    socket?.didOpen(protocol: `protocol`)
  }

  func urlSession(
    _ session: URLSession,
    webSocketTask: URLSessionWebSocketTask,
    didCloseWith closeCode: URLSessionWebSocketTask.CloseCode,
    reason: Data?
  ) {
    socket?.didComplete(error: nil)
  }

  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    socket?.didComplete(error: error)
  }
}
