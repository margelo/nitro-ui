internal import NitroModules

extension Double {
  /// Truncates a JS number to an integer. Throws for NaN, infinities and values outside of the integer's range.
  func toInteger<T: FixedWidthInteger>(_ type: T.Type = T.self, name: String) throws -> T {
    guard isFinite, let value = T(exactly: rounded(.towardZero)) else {
      throw RuntimeError("`\(name)` is not a valid integer! (Received: \(self))")
    }
    return value
  }
}
