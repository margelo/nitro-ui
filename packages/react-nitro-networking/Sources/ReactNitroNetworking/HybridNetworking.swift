internal import NitroModules
internal import Foundation

final class HybridNetworking: HybridNetworkingSpec {
  static let session = URLSession(configuration: .default)

  static func fetch(url: String, options: RequestOptions?) throws -> any Promise<any HybridResponseSpec> {
    guard let url = URL(string: url) else {
      throw RuntimeError("Invalid URL: \"\(url)\"")
    }
    var request = URLRequest(url: url)
    let method = options?.method ?? .get
    request.httpMethod = method.stringValue
    request.allHTTPHeaderFields = options?.headers
    if let body = options?.body {
      guard method != .get && method != .head else {
        throw RuntimeError("GET and HEAD requests cannot have a body.")
      }
      let contentType: String
      switch body {
      case .first(let buffer):
        request.httpBody = buffer.withUnsafeBytes { Data($0) }
        contentType = "application/octet-stream"
      case .second(let text):
        request.httpBody = Data(text.utf8)
        contentType = "text/plain;charset=UTF-8"
      }
      if request.value(forHTTPHeaderField: "Content-Type") == nil {
        request.setValue(contentType, forHTTPHeaderField: "Content-Type")
      }
    }
    return .async { [session, request] in
      let delegate = NetworkingTaskDelegate(request: request)
      let (bytes, response) = try await session.bytes(for: request, delegate: delegate)
      if delegate.blockedRedirect {
        bytes.task.cancel()
        throw RuntimeError("Requests with headers or a body cannot follow cross-origin redirects.")
      }
      return try HybridResponse(bytes: bytes, response: response, redirected: delegate.redirected)
    }
  }
}
