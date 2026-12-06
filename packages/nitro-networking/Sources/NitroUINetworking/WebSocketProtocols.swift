internal import NitroModules

enum WebSocketProtocols {
  /// Checks subprotocols the way `new WebSocket(url, protocols)` does on the web:
  /// each must be a non-empty RFC 7230 token and appear once.
  static func validate(_ protocols: [String]?) throws -> [String] {
    guard let protocols else { return [] }
    var seen = Set<String>()
    for value in protocols {
      guard !value.isEmpty, value.utf8.allSatisfy(isTokenByte) else {
        throw RuntimeError(
          "Invalid WebSocket subprotocol: \"\(value)\". Expected a non-empty HTTP token.")
      }
      guard seen.insert(value).inserted else {
        throw RuntimeError("Duplicate WebSocket subprotocol: \"\(value)\".")
      }
    }
    return protocols
  }

  private static func isTokenByte(_ byte: UInt8) -> Bool {
    switch byte {
    case UInt8(ascii: "0")...UInt8(ascii: "9"), UInt8(ascii: "a")...UInt8(ascii: "z"),
      UInt8(ascii: "A")...UInt8(ascii: "Z"):
      return true
    default:
      return "!#$%&'*+-.^_`|~".utf8.contains(byte)
    }
  }
}
