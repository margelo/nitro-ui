#if DEBUG
struct ErrorStackFrame: Decodable {
  let name: String
  let file: String
  let line: Int
  let column: Int
  let `internal`: Bool
  let editorLocation: String?
}
#endif
