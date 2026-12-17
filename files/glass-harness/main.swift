import Foundation

var failures = 0
func check(_ name: String, _ cond: Bool, _ detail: String) {
  print("\(cond ? "PASS" : "FAIL") \(name): \(detail)")
  if !cond { failures += 1 }
}
func describe(_ calls: [GlassCall]) -> String {
  if calls.isEmpty { return "no calls" }
  return calls.map { c in
    "\(c.kind)(effect=\(c.effect), animated=\(c.animated), duration=\(c.duration.map { String($0) } ?? "nil"), interactive=\(c.interactive), tint=\(c.tint.map { String($0) } ?? "nil"))"
  }.joined(separator: "; ")
}
// Mirrors createInstance: setters in prop order, then afterUpdate.
func mounted(_ props: (HybridNativeLiquidGlassView) throws -> Void) throws -> HybridNativeLiquidGlassView {
  let g = try HybridNativeLiquidGlassView()
  try props(g)
  try g.afterUpdate()
  g.view.calls.removeAll()
  return g
}
// Mirrors commitUpdate: changed setters in prop order, then afterUpdate.
func update(_ g: HybridNativeLiquidGlassView, _ props: (HybridNativeLiquidGlassView) throws -> Void) throws -> [GlassCall] {
  try props(g)
  try g.afterUpdate()
  let c = g.view.calls
  g.view.calls.removeAll()
  return c
}

do {
  do {
    let g = try HybridNativeLiquidGlassView()
    check("constructor-applies-glass-once", g.view.calls.count == 1 && g.view.calls[0].kind == "update", describe(g.view.calls))
  }
  do {
    let g = try mounted { $0.effect = .regular; $0.animated = true }
    let c = try update(g) { $0.effect = .clear; $0.animated = false }
    check("effect-then-animated=false", c.count == 1 && c[0].kind == "update" && c[0].effect == .clear && !c[0].animated, describe(c))
  }
  do {
    let g = try mounted { $0.effect = .regular; $0.animated = true }
    let c = try update(g) { $0.animated = false; $0.effect = .clear }
    check("animated=false-then-effect", c.count == 1 && c[0].kind == "update" && c[0].effect == .clear && !c[0].animated, describe(c))
  }
  do {
    let g = try mounted { $0.effect = .none; $0.animated = false }
    let c = try update(g) { $0.effect = .regular; $0.animated = true; $0.animationDuration = 2.0 }
    check("effect-then-animated+duration", c.count == 1 && c[0].kind == "update" && c[0].effect == .regular && c[0].animated && c[0].duration == 2.0, describe(c))
  }
  do {
    let g = try mounted { $0.effect = .regular; $0.interactive = false }
    let c = try update(g) { $0.effect = .clear; $0.interactive = true }
    check("effect+interactive-single-replace", c.count == 1 && c[0].kind == "replace" && c[0].effect == .clear && c[0].interactive, describe(c))
  }
  do {
    let g = try mounted { $0.interactive = true; $0.effect = .regular }
    let c = try update(g) { $0.interactive = false }
    check("interactive-off-replaces", c.count == 1 && c[0].kind == "replace" && !c[0].interactive, describe(c))
  }
  do {
    let g = try mounted { $0.effect = .regular; $0.animated = true }
    let c = try update(g) { $0.tintColor = 0xff0000ff; $0.effect = .clear; $0.animated = false }
    check("tint+effect+animated=false-single-update", c.count == 1 && c[0].kind == "update" && c[0].tint == 0xff0000ff && c[0].effect == .clear && !c[0].animated, describe(c))
  }
  do {
    let g = try mounted { $0.effect = .regular }
    let c = try update(g) { $0.colorScheme = .dark }
    check("colorScheme-only-no-glass-call", c.isEmpty && g.view.overrideUserInterfaceStyle == .dark, describe(c))
  }
  do {
    let g = try mounted { $0.effect = .regular }
    let c = try update(g) { $0.animated = false; $0.animationDuration = 0.5 }
    check("animation-props-only-no-glass-call", c.isEmpty, describe(c))
  }
  do {
    let g = try HybridNativeLiquidGlassView()
    g.view.calls.removeAll()
    g.effect = .clear; g.animated = false; g.animationDuration = 1.0
    try g.afterUpdate()
    let c = g.view.calls
    check("initial-mount-last-call-uses-new-props", c.last.map { $0.effect == .clear && !$0.animated && $0.duration == 1.0 } ?? false, describe(c))
  }
  do {
    let g = try mounted { $0.effect = .regular; $0.animated = true }
    let c1 = try update(g) { $0.effect = .clear }
    let c2 = try update(g) { $0.effect = .clear }
    check("consecutive-updates-flags-reset", c1.count == 1 && c2.count == 1, "first=[\(describe(c1))] second=[\(describe(c2))]")
  }
  do {
    let g = try mounted { $0.effect = .regular; $0.animated = true }
    g.effect = .clear
    g.tintColor = Double.nan
    var threw = false
    do { try g.afterUpdate() } catch { threw = true }
    let c1 = g.view.calls; g.view.calls.removeAll()
    g.animated = false
    var threw2 = false
    do { try g.afterUpdate() } catch { threw2 = true }
    let c2 = g.view.calls; g.view.calls.removeAll()
    g.tintColor = 0xff0000ff
    try g.afterUpdate()
    let c3 = g.view.calls
    print("PROBE invalid-tint+effect: threw=\(threw) calls=[\(describe(c1))] | next animated-only update threw=\(threw2) calls=[\(describe(c2))] | after valid tint calls=[\(describe(c3))]")
  }
} catch {
  print("ERROR unexpected throw: \(error)")
  failures += 1
}
print("failures=\(failures)")
exit(failures == 0 ? 0 : 1)
