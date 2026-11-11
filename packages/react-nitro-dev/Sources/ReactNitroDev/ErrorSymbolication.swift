#if DEBUG
struct ErrorSymbolication: Decodable {
  let message: String
  let frames: [ErrorStackFrame]
  let source: ErrorSource?
}
#endif
