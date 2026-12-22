import Foundation

let mode = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "?"
let cases: [(String, String?)] = [
  ("http://localhost:8080/get?filter[name]=1&city=New%20York%20%26%20K%C3%B6ln", "http://localhost:8080/get?filter%5Bname%5D=1&city=New%20York%20%26%20K%C3%B6ln"),
  ("http://localhost/get?full name=1&city=New%20York", "http://localhost/get?full%20name=1&city=New%20York"),
  ("http://localhost/get?gr\u{00F6}\u{00DF}e=1&city=New%20York", "http://localhost/get?gr%C3%B6%C3%9Fe=1&city=New%20York"),
  ("http://localhost/get?100%=1&city=New%20York", "http://localhost/get?100%25=1&city=New%20York"),
  ("http://[::1]:8080/a b?q=1", "http://[::1]:8080/a%20b?q=1"),
  ("ws://localhost:8080/ws?x=a|b", "ws://localhost:8080/ws?x=a%7Cb"),
  ("https://exa mple.com", nil),
  ("https://[", nil),
  ("http://h/p#frag#x", "http://h/p#frag%23x"),
  ("http://h?q=%zz%4", "http://h?q=%25zz%254"),
  ("http://h/%", "http://h/%25"),
  ("http://h/a%2Fb?x=%2B", "http://h/a%2Fb?x=%2B"),
  ("http://user:p%40ss@h/x", "http://user:p%40ss@h/x"),
  ("https://example.com/path?a=1&b=2#f", "https://example.com/path?a=1&b=2#f"),
  ("file:///tmp/My File.jpg", "file:///tmp/My%20File.jpg"),
  ("", nil),
  ("https://k\u{00F6}ln.example/a b", "IDN"),
  ("http://h:8080", "http://h:8080"),
  ("http://h?a=b c#x y", "http://h?a=b%20c#x%20y"),
]
var failures = 0
for (input, expected) in cases {
  let url = URL(encoding: input)
  let got = url?.absoluteString
  var ok: Bool
  if expected == "IDN" { ok = got != nil && got!.hasSuffix("/a%20b") } else { ok = got == expected }
  if !ok { failures += 1 }
  let items = url.flatMap { URLComponents(url: $0, resolvingAgainstBaseURL: false)?.queryItems }?.map { "\($0.name)=\($0.value ?? "nil")" }.joined(separator: "&") ?? "-"
  print("[\(mode)] \(ok ? "OK  " : "DIFF") in=\(input.debugDescription) got=\(got ?? "nil") host=\(url?.host ?? "nil") frag=\(url?.fragment ?? "nil") items=\(items)")
}
print("[\(mode)] SUMMARY failures=\(failures) of \(cases.count)")
