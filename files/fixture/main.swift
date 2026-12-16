import Foundation

var failures = 0
func check(_ name: String, _ actual: String?, _ expected: String?) {
  let ok = actual == expected
  if !ok { failures += 1 }
  print("\(ok ? "PASS" : "FAIL") \(name): got \(actual.map { "\"\($0)\"" } ?? "nil") expected \(expected.map { "\"\($0)\"" } ?? "nil")")
}

var a = AccessibilityAttributes()
check("empty", a.value, nil)
a.valueMin = 0.2; a.valueMax = 2; a.valueNow = 0.6; a.valueText = "0.6 seconds"
check("valuetext wins", a.value, "0.6 seconds")
a.valueText = nil
check("0.6 in 0.2..2", a.value, "22%")
a.valueNow = 0.8
check("0.8 in 0.2..2", a.value, "33%")
a.valueNow = 2
check("max in range", a.value, "100%")

var b = AccessibilityAttributes()
b.valueMin = 0; b.valueMax = 100; b.valueNow = 0
check("zero in 0..100", b.value, "0%")
b.valueNow = 40; b.checked = .checked; b.busy = true
check("value before states", b.value, "40%, checked, busy")
b.valueNow = nil
check("min/max without now", b.value, "checked, busy")

var c = AccessibilityAttributes()
c.valueNow = 5
check("now only", c.value, "5")
c.valueMin = 1; c.valueMax = 1
check("min == max", c.value, "5")
c.valueMin = 10; c.valueMax = 0
check("inverted range", c.value, "5")
c.valueMin = nil; c.valueMax = nil; c.valueNow = nil
check("cleared", c.value, nil)

print("failures: \(failures)")
exit(failures == 0 ? 0 : 1)
