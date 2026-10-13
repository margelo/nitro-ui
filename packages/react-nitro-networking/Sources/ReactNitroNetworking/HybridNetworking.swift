internal import NitroModulesAppleSwift
internal import Foundation

final class HybridNetworking: HybridNetworkingSpec {
  static let session = URLSession(configuration: .default)

  static func fetch(url: String) throws -> any Promise<any HybridResponseSpec> {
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
