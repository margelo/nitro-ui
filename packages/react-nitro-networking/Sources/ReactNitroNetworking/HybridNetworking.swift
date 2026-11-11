internal import NitroModules
internal import Foundation

final class HybridNetworking: HybridNetworkingSpec {
  static let session = URLSession(configuration: .default)

  static func fetch(url: String, options: RequestOptions?) throws -> any Promise<any HybridResponseSpec> {
    guard let url = URL(string: url) else {
      throw RuntimeError("Invalid URL: \"\(url)\"")
    }
    var request = URLRequest(url: url)
    let headers = options?.headers
    request.allHTTPHeaderFields = headers
    return .async { [session, request] in
      let delegate = NetworkingTaskDelegate(headers: headers)
      let (bytes, response) = try await session.bytes(for: request, delegate: delegate)
      if delegate.blockedRedirect {
        bytes.task.cancel()
        throw RuntimeError("Requests with headers cannot follow cross-origin redirects.")
      }
      return try HybridResponse(bytes: bytes, response: response, redirected: delegate.redirected)
    }
  }
}
