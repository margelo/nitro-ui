internal import Foundation

final class NetworkingTaskDelegate: NSObject, URLSessionTaskDelegate {
  private(set) var redirected = false

  func urlSession(
    _ session: URLSession,
    task: URLSessionTask,
    willPerformHTTPRedirection response: HTTPURLResponse,
    newRequest request: URLRequest,
    completionHandler: @escaping (URLRequest?) -> Void
  ) {
    redirected = true
    completionHandler(request)
  }
}
