import Foundation

let base = CommandLine.arguments[1]
let session = URLSession(configuration: .default)
let stamp = Int(Date().timeIntervalSince1970 * 1000)
var failures = 0

// Mirrors HybridNetworking.fetch lines 12-21 at head.
func build(_ url: URL, _ headers: [String: String]?, applyFix: Bool) -> URLRequest {
  var request = URLRequest(url: url)
  request.httpMethod = "GET"
  request.allHTTPHeaderFields = headers
  if applyFix {
    let conditionalHeaders = ["If-None-Match", "If-Modified-Since", "If-Match", "If-Unmodified-Since", "If-Range"]
    if conditionalHeaders.contains(where: { request.value(forHTTPHeaderField: $0) != nil }) {
      request.cachePolicy = .reloadIgnoringLocalCacheData
    }
  }
  return request
}

func get(_ request: URLRequest) async throws -> (Int, String) {
  let (data, response) = try await session.data(for: request)
  let http = response as! HTTPURLResponse
  return (http.statusCode, String(decoding: data, as: UTF8.self))
}

func check(_ name: String, _ cond: Bool, _ detail: String) {
  print("\(cond ? "PASS" : "FAIL") \(name): \(detail)")
  if !cond { failures += 1 }
}

func url(_ tag: String) -> URL { URL(string: "\(base)/etag?run=\(tag)-\(stamp)")! }

// A: control, default policy (behaviour on main).
do {
  let u = url("A")
  let first = try await get(build(u, nil, applyFix: false))
  let second = try await get(build(u, ["If-None-Match": "\"v1\""], applyFix: false))
  print("OBSERVE A default-policy: first=\(first.0) second=\(second.0) body=\(second.1)")
  check("A premise: default policy turns the 304 into 200", second.0 == 200, "second=\(second.0)")
}
// B: fix, exact header name.
do {
  let u = url("B")
  let first = try await get(build(u, nil, applyFix: true))
  check("B first", first.0 == 200, "status=\(first.0) body=\(first.1)")
  let req = build(u, ["If-None-Match": "\"v1\""], applyFix: true)
  check("B policy", req.cachePolicy == .reloadIgnoringLocalCacheData, "policy=\(req.cachePolicy.rawValue)")
  let second = try await get(req)
  check("B conditional gets 304", second.0 == 304, "status=\(second.0) body=\(second.1)")
  // D: a later plain fetch still gets a full 200 with body.
  let third = try await get(build(u, nil, applyFix: true))
  check("D plain fetch after 304", third.0 == 200 && third.1.contains("version"), "status=\(third.0) body=\(third.1)")
}
// C: fix, lowercase header name as JS Headers produce.
do {
  let u = url("C")
  _ = try await get(build(u, nil, applyFix: true))
  let req = build(u, ["if-none-match": "\"v1\""], applyFix: true)
  check("C lowercase policy", req.cachePolicy == .reloadIgnoringLocalCacheData, "policy=\(req.cachePolicy.rawValue)")
  let second = try await get(req)
  check("C lowercase conditional gets 304", second.0 == 304, "status=\(second.0)")
}
// E: fix, non-matching tag still returns full body.
do {
  let u = url("E")
  _ = try await get(build(u, nil, applyFix: true))
  let second = try await get(build(u, ["If-None-Match": "\"v0\""], applyFix: true))
  check("E mismatched tag gets 200 body", second.0 == 200 && second.1.contains("version"), "status=\(second.0) body=\(second.1)")
}
// F: non-conditional requests keep the protocol policy.
do {
  let req = build(url("F"), ["Accept": "application/json"], applyFix: true)
  check("F non-conditional policy unchanged", req.cachePolicy == .useProtocolCachePolicy, "policy=\(req.cachePolicy.rawValue)")
}
print("failures=\(failures)")
exit(failures == 0 ? 0 : 1)
