import Foundation

@inline(never)
func firstLineCharacters(_ text: String) -> String {
  guard let lineBreak = text.firstIndex(where: \.isNewline) else { return text }
  return String(text[..<lineBreak])
}

@inline(never)
func firstLineScalars(_ text: String) -> String {
  guard let lineBreak = text.unicodeScalars.firstIndex(where: { scalar in
    switch scalar.value {
    case 10...13, 0x85, 0x2028, 0x2029: return true
    default: return false
    }
  }) else { return text }
  return String(text[..<lineBreak])
}

func price(_ row: Int, _ revision: Int) -> String {
  let cents = (row * 7919 + revision * 104729) % 1000000
  return String(format: "%.2f", Double(cents) / 100)
}

var labels: [String] = []
for revision in 1...31 { for row in 0..<128 { labels.append(price(row, revision)) } }

// Exhaustive equivalence: every scalar in several contexts, plus each newline after every scalar.
let newlines: [Unicode.Scalar] = ["\n", "\u{B}", "\u{C}", "\r", "\u{85}", "\u{2028}", "\u{2029}"]
var cases = 0
var mismatches = 0
var examples: [String] = []
func check(_ s: String) {
  cases += 1
  if firstLineCharacters(s) != firstLineScalars(s) || firstLineCharacters(s).unicodeScalars.count != firstLineScalars(s).unicodeScalars.count {
    mismatches += 1
    if examples.count < 5 { examples.append(s.debugDescription) }
  }
}
for v in 0...0x10FFFF {
  guard let u = Unicode.Scalar(v) else { continue }
  let c = String(Character(u))
  check("a" + c + "b")
  check(c + "\u{301}\nz")
  check("e\u{301}" + c + "\r\nq")
  for n in newlines { check(c + String(Character(n)) + "x") }
}
for s in ["a\r\nb", "\r\n", "\n\r", "\u{1F468}\u{200D}\u{1F469}\rq", "\u{600}\nx", "\u{1100}\u{2028}\u{1161}", "no break", ""] { check(s) }

var sink = 0
func measure(_ f: (String) -> String, passes: Int) -> Double {
  let start = DispatchTime.now().uptimeNanoseconds
  for _ in 0..<passes { for label in labels { sink &+= f(label).utf8.count } }
  let end = DispatchTime.now().uptimeNanoseconds
  return Double(end - start) / Double(passes * labels.count)
}
let passes = 200
for _ in 0..<3 { _ = measure(firstLineCharacters, passes: passes); _ = measure(firstLineScalars, passes: passes) }
var old: [Double] = []
var new: [Double] = []
let rounds = 31
for round in 0..<rounds {
  if round % 2 == 0 {
    old.append(measure(firstLineCharacters, passes: passes)); new.append(measure(firstLineScalars, passes: passes))
  } else {
    new.append(measure(firstLineScalars, passes: passes)); old.append(measure(firstLineCharacters, passes: passes))
  }
}
func median(_ v: [Double]) -> Double { let s = v.sorted(); return s[s.count / 2] }
let ratios = zip(old, new).map { $0.1 / $0.0 }
print("Equivalence: \(cases) strings, \(mismatches) mismatches \(examples)")
print("Microbenchmark (macOS host -O): \(rounds) alternating rounds x \(passes) passes x \(labels.count) labels after 3 warmup rounds")
print(String(format: "  base Character.isNewline median %.2f ns/call [min %.2f max %.2f]", median(old), old.min()!, old.max()!))
print(String(format: "  head unicodeScalars median %.2f ns/call [min %.2f max %.2f]", median(new), new.min()!, new.max()!))
print(String(format: "  median paired ratio head/base %.4f (%+.2f%%)", median(ratios), (median(ratios) - 1) * 100))
print("  sink \(sink)")
