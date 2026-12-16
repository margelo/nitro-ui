import Foundation
// Mirrors the base conversion `Int(newValue)` / `Int(index)`.
let v = Double(CommandLine.arguments[1])!
let i = Int(v)
print("converted \(v) -> \(i)")
