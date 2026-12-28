internal import Foundation
internal import NitroModules

enum WebSocketURL {
  static func parse(_ value: String) throws -> URL {
    guard let url = URL(string: value),
      let scheme = url.scheme?.lowercased(),
      scheme == "ws" || scheme == "wss",
      let host = url.host, !host.isEmpty,
      url.fragment == nil,
      // URLSession raises an exception, which ends the app, for a scheme with upper-case letters.
      let normalized = URL(string: scheme + url.absoluteString.dropFirst(scheme.count))
    else {
      throw RuntimeError(
        "Invalid WebSocket URL: \"\(value)\". Expected an absolute ws:// or wss:// URL without a fragment."
      )
    }
    return normalized
  }
}
