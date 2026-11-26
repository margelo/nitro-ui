internal import NitroModules
internal import Foundation

final class HybridNetworking: HybridNetworkingSpec {
  static let session = URLSession(configuration: .default)

  static func fetch(url: String, options: RequestOptions?) -> any Promise<any HybridResponseSpec> {
    guard let url = URL(string: url) else {
      let error = RuntimeError("Invalid URL: \"\(url)\"")
      return .rejected(with: error)
    }
    var request = URLRequest(url: url)
    let method = options?.method ?? .get
    request.httpMethod = method.stringValue
    request.allHTTPHeaderFields = options?.headers
    if let body = options?.body {
      guard method != .get && method != .head else {
        let error = RuntimeError("GET and HEAD requests cannot have a body.")
        return .rejected(with: error)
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
      return try HybridResponse(bytes: bytes, response: response, redirected: delegate.redirected)
    }
  }

  static func readFormDataFile(uri: String) -> any Promise<ArrayBuffer> {
    return .parallel {
      let url: URL
      if uri.hasPrefix("/") {
        url = URL(fileURLWithPath: uri)
      } else {
        guard let file = URL(string: uri), file.isFileURL else {
          throw RuntimeError("Expected a file URL or an absolute path for a FormData file.")
        }
        url = file
      }
      let data = try Data(contentsOf: url)
      return try ArrayBuffer.copy(data: data)
    }
  }
}
