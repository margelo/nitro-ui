#if DEBUG
struct ErrorSource: Decodable {
  let fileName: String
  let code: String
  let firstLine: Int
  let line: Int
  let column: Int
  let editorLocation: String?
  let tokens: [[ErrorToken]]
}
#endif
