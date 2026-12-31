import Foundation

final class Box { let n: Int; init(_ n: Int) { self.n = n } }
let limit = 1170 * 2532 * 4 * 2

func fresh() -> NSCache<NSNumber, Box> {
  let c = NSCache<NSNumber, Box>()
  c.totalCostLimit = limit
  return c
}

// Control: small entry under limit
let a = fresh()
a.setObject(Box(1), forKey: 1, cost: 64 * 64 * 4)
print("RESULT control_small_present=\(a.object(forKey: 1) != nil)")

// Control 2: entry just under limit
let b = fresh()
b.setObject(Box(2), forKey: 2, cost: 2048 * 2048 * 4)
print("RESULT under_limit_16MB_present=\(b.object(forKey: 2) != nil)")

// Oversized: 12MP photo full decode (4032x3024 BGRA)
let c = fresh()
c.setObject(Box(3), forKey: 3, cost: 4032 * 3024 * 4)
print("RESULT oversized_48MB_present_immediately=\(c.object(forKey: 3) != nil)")

// Oversized alone, then small: does it survive
let d = fresh()
d.setObject(Box(4), forKey: 4, cost: limit + 1)
print("RESULT limit_plus_one_present=\(d.object(forKey: 4) != nil)")

// Harness scenario: small first, then four 2048^2 entries
let e = fresh()
e.setObject(Box(10), forKey: 10, cost: 64 * 64 * 4)
for i in 0..<4 { e.setObject(Box(20 + i), forKey: NSNumber(value: 20 + i), cost: 2048 * 2048 * 4) }
print("RESULT harness_small_still_present=\(e.object(forKey: 10) != nil)")
print("RESULT harness_big_present=\((0..<4).map { e.object(forKey: NSNumber(value: 20 + $0)) != nil })")
