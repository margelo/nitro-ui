internal import Foundation

final class NetworkingTaskDelegate: NSObject, URLSessionTaskDelegate {
  private let headers: [String: String]?
  private(set) var redirected = false
  private(set) var blockedRedirect = false

  init(headers: [String: String]?) {
    self.headers = headers
  }

  func urlSession(
    _ session: URLSession,
    task: URLSessionTask,
    willPerformHTTPRedirection response: HTTPURLResponse,
    newRequest request: URLRequest,
    completionHandler: @escaping (URLRequest?) -> Void
  ) {
    var redirectRequest = request
    if let headers, !headers.isEmpty {
      let source = Origin(url: response.url)
      let destination = Origin(url: request.url)
      if source == nil || source != destination {
        blockedRedirect = true
        completionHandler(nil)
        return
      }
      // URLSession can remove Authorization before delivering the redirect request.
      for (name, value) in headers {
        redirectRequest.setValue(value, forHTTPHeaderField: name)
      }
    }
    redirected = true
    completionHandler(redirectRequest)
  }
}

private struct Origin: Equatable {
  let scheme: String
  let host: String
  let port: Int

  init?(url: URL?) {
    guard let url, let scheme = url.scheme, let host = url.host() else {
      return nil
    }
    let normalizedScheme = scheme.lowercased()
    let defaultPort: Int
    switch normalizedScheme {
    case "http": defaultPort = 80
    case "https": defaultPort = 443
    default: return nil
    }
    self.scheme = normalizedScheme
    self.host = host.lowercased()
    self.port = url.port ?? defaultPort
  }
}
