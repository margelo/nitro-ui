internal import Foundation

class NetworkingTaskDelegate: NSObject, URLSessionTaskDelegate {
  private let originalRequest: URLRequest
  private var crossedOrigin = false
  private(set) var redirected = false

  let cancellation: HybridFetchCancellation?

  init(request: URLRequest, cancellation: HybridFetchCancellation? = nil) {
    originalRequest = request
    self.cancellation = cancellation
  }

  func urlSession(_ session: URLSession, didCreateTask task: URLSessionTask) {
    cancellation?.attach(task)
  }

  func urlSession(
    _ session: URLSession,
    task: URLSessionTask,
    willPerformHTTPRedirection response: HTTPURLResponse,
    newRequest request: URLRequest,
    completionHandler: @escaping (URLRequest?) -> Void
  ) {
    var redirectRequest = request
    redirectRequest.httpShouldHandleCookies = originalRequest.httpShouldHandleCookies
    if let headers = originalRequest.allHTTPHeaderFields, !headers.isEmpty {
      if !crossedOrigin {
        let source = Origin(url: response.url)
        let destination = Origin(url: request.url)
        crossedOrigin = source == nil || source != destination
      }
      if crossedOrigin {
        redirectRequest.setValue(nil, forHTTPHeaderField: "Authorization")
        redirectRequest.setValue(nil, forHTTPHeaderField: "Cookie")
      } else {
        // URLSession can remove Authorization even on same-origin redirects.
        for (name, value) in headers {
          redirectRequest.setValue(value, forHTTPHeaderField: name)
        }
      }
    }
    if request.httpMethod != originalRequest.httpMethod {
      for name in ["Content-Type", "Content-Length", "Content-Encoding", "Content-Language", "Content-Location"] {
        redirectRequest.setValue(nil, forHTTPHeaderField: name)
      }
    } else if response.statusCode == 307 || response.statusCode == 308 {
      redirectRequest.httpBody = originalRequest.httpBody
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
