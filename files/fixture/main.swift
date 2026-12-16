import Foundation
var failures = 0
func check(_ name: String, _ ok: Bool, _ detail: String = "") {
  print((ok ? "PASS " : "FAIL ") + name + (detail.isEmpty ? "" : " -> " + detail))
  if !ok { failures += 1 }
}

let gc: [(Double, Int)] = [
  (.nan, Int.max), (.infinity, Int.max), (-.infinity, Int.min),
  (1e300, Int.max), (-1e300, Int.min), (2.9, 2), (-2.9, -2), (-0.0, 0), (1, 1),
  (9223372036854775807.0, Int.max), (-9223372036854775808.0, Int.min), (0.9999, 0)
]
for (input, expected) in gc {
  let got = gestureCount(input)
  check("gestureCount(\(input)) == \(expected)", got == expected, "\(got)")
}

func tryValidate(_ i: Double?, _ d: [Double]) -> String? {
  do { try validate(i, d); return nil } catch let e as RuntimeError { return e.message } catch { return "other" }
}
let two = [0.5, 1.0]
for bad in [Double.nan, .infinity, -.infinity, 1e300, 2, -1.5, -2] {
  let msg = tryValidate(bad, two)
  check("validate(\(bad)) throws out of range", msg?.hasSuffix("is out of range for 2 sheet heights.") == true, msg ?? "no throw")
}
for good in [nil, -1, -0.5, 0, 1, 1.9] as [Double?] {
  let msg = tryValidate(good, two)
  check("validate(\(String(describing: good))) accepted", msg == nil, msg ?? "ok")
}
let ii: [(Double?, Int)] = [(nil, 0), (.nan, 0), (.infinity, 0), (1e300, 0), (-1, 1), (1.5, 1), (0, 0)]
for (v, expected) in ii {
  let got = initialIndex(v, count: 2)
  check("initialIndex(\(String(describing: v))) == \(expected)", got == expected, "\(got)")
}
print("failures: \(failures)")
if failures > 0 { exit(1) }
