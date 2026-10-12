internal import NitroModulesAppleSwift
internal import Foundation

final class HybridNetworking: HybridNetworkingSpec {
  private let session = URLSession(configuration: .default)

  func createWebSocket(url: String) throws -> any HybridWebSocketSpec {
    return HybridWebSocket(session: session, url: try WebSocketURL.parse(url))
  }
  
  func fetch(url: String) throws -> any Promise<any HybridResponseSpec> {
    guard let url = URL(string: url) else {
      throw RuntimeError("Invalid URL: \"\(url)\"")
    }
    return .async { [session] in
      let delegate = NetworkingTaskDelegate()
      let (bytes, response) = try await session.bytes(from: url, delegate: delegate)
      return HybridResponse(bytes: bytes, response: response, redirected: delegate.redirected)
    }
  }
}
