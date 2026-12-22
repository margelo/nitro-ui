import Foundation

let cases: [(String, String?)] = [
  ("http://localhost:3000/get?filter[name]=1&city=New%20York%20%26%20K%C3%B6ln", "http://localhost:3000/get?filter%5Bname%5D=1&city=New%20York%20%26%20K%C3%B6ln"),
  ("http://h/get?full name=1&city=New%20York", "http://h/get?full%20name=1&city=New%20York"),
  ("http://h/get?gr\u{00F6}\u{00DF}e=1&c=%20", "http://h/get?gr%C3%B6%C3%9Fe=1&c=%20"),
  ("http://h/get?100%=1&c=%20", "http://h/get?100%25=1&c=%20"),
  ("http://[::1]:8080/a b?x=%41", "http://[::1]:8080/a%20b?x=%41"),
  ("http://h/p?q=1#frag#more", "http://h/p?q=1#frag%23more"),
  ("file:///tmp/My File.jpg", "file:///tmp/My%20File.jpg"),
  ("https://exa mple.com", nil),
  ("https://[", nil),
  ("http://h/a%2", "http://h/a%252"),
  ("http://h/a%", "http://h/a%25"),
  ("http://h?x=a b", "http://h?x=a%20b"),
  ("ws://host/chat?room=a b&k=%7C", "ws://host/chat?room=a%20b&k=%7C"),
  ("https://user:p%40ss@host/p q", "https://user:p%40ss@host/p%20q"),
  ("http://h/already/valid?a=1&b=%2F#x", "http://h/already/valid?a=1&b=%2F#x"),
]
let observeOnly = ["https://m\u{00FC}nchen.de/stra\u{00DF}e?q=%20 x", "/p?a b&next=http://x/y"]

print("OS: \(ProcessInfo.processInfo.operatingSystemVersionString)")
var failures = 0
for (input, expected) in cases {
  let viaString = URL(string: input)?.absoluteString ?? "nil"
  #if HAS_ENCODING
  let viaEncoding = URL(encoding: input)?.absoluteString
  let ok = viaEncoding == expected
  if !ok { failures += 1 }
  print("\(ok ? "PASS" : "FAIL") in=\(input) string=\(viaString) encoding=\(viaEncoding ?? "nil") expected=\(expected ?? "nil")")
  #else
  print("BASE in=\(input) string=\(viaString)")
  #endif
}
for input in observeOnly {
  let viaString = URL(string: input)?.absoluteString ?? "nil"
  #if HAS_ENCODING
  print("OBSERVE in=\(input) string=\(viaString) encoding=\(URL(encoding: input)?.absoluteString ?? "nil")")
  #else
  print("OBSERVE in=\(input) string=\(viaString)")
  #endif
}
#if HAS_ENCODING
print("SUMMARY head failures=\(failures) of \(cases.count)")
#else
print("SUMMARY base control only")
#endif
