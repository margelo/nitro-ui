import UIKit
import CoreText

// Test doubles for the nitrogen-generated / spec types the copied sources reference.
enum FontVariant: Int32, Hashable, CaseIterable { case smallCaps = 0, oldstyleNums, liningNums, tabularNums, proportionalNums }
enum TextAlignment { case start, center, end, justify }

var failures = 0
func check(_ name: String, _ ok: Bool, _ detail: String) {
  print("\(ok ? "PASS" : "FAIL") \(name): \(detail)")
  if !ok { failures += 1 }
}
func f2(_ v: CGFloat) -> String { String(format: "%.3f", Double(v)) }

let scale: CGFloat = 1000
let tol: CGFloat = 1

func style(_ font: UIFont, _ kern: CGFloat?) -> TextLine.Style {
  TextLine.Style(font: font, color: UIColor.black.cgColor, alignment: nil, truncatesTail: true, lineHeight: nil, letterSpacing: kern)
}
func resolved(_ variants: [FontVariant], _ size: CGFloat, weight: UIFont.Weight = .regular) -> UIFont {
  FontVariants.apply(variants, to: UIFont.systemFont(ofSize: size, weight: weight))
}
func ct(_ text: String, _ variants: [FontVariant] = [], kern: CGFloat? = nil, size: CGFloat = 20, reusing prev: TextLine? = nil) -> (CGFloat, TextLine) {
  let line = TextLine(text: text, style: style(resolved(variants, size), kern), reusing: prev)!
  return (line.size(displayScale: scale).width, line)
}
// Mirrors the attributes HybridLabel builds for the `label` renderer.
func lbl(_ text: String, _ variants: [FontVariant] = [], kern: CGFloat? = nil, size: CGFloat = 20) -> CGFloat {
  let f = resolved(variants, size)
  let p = NSMutableParagraphStyle(); p.lineBreakMode = .byTruncatingTail; p.alignment = .natural
  var a: [NSAttributedString.Key: Any] = [.font: f, .foregroundColor: UIColor.black, .paragraphStyle: p]
  if let kern { a[.kern] = kern }
  let l = UILabel(); l.font = f; l.numberOfLines = 1; l.lineBreakMode = .byTruncatingTail
  l.attributedText = NSAttributedString(string: text, attributes: a)
  return l.sizeThatFits(CGSize(width: CGFloat.greatestFiniteMagnitude, height: CGFloat.greatestFiniteMagnitude)).width
}

typealias Measure = (String, [FontVariant], CGFloat?, CGFloat) -> CGFloat
let renderers: [(String, Measure)] = [
  ("core-text", { t, v, k, s in ct(t, v, kern: k, size: s).0 }),
  ("label", { t, v, k, s in lbl(t, v, kern: k, size: s) }),
]

for (name, m) in renderers {
  let tOnes = m("1111111111", [.tabularNums], nil, 20), tZeros = m("0000000000", [.tabularNums], nil, 20)
  check("\(name) tabular-nums equal digits", abs(tOnes - tZeros) <= 0.01, "ones=\(f2(tOnes)) zeros=\(f2(tZeros))")
  let pOnes = m("1111111111", [.proportionalNums], nil, 20), pZeros = m("0000000000", [.proportionalNums], nil, 20)
  check("\(name) proportional-nums narrower 1", pZeros - pOnes > tol, "ones=\(f2(pOnes)) zeros=\(f2(pZeros))")
  let dOnes = m("1111111111", [], nil, 20), dZeros = m("0000000000", [], nil, 20)
  print("INFO \(name) default digits: ones=\(f2(dOnes)) zeros=\(f2(dZeros))")
  check("\(name) tabular differs from proportional", tOnes - pOnes > tol, "tab=\(f2(tOnes)) prop=\(f2(pOnes))")

  let plain = m("Spacing", [], nil, 20), spaced = m("Spacing", [], 4, 20)
  let added = spaced - plain
  check("\(name) kern 4 widens by 6*4..7*4", added >= 24 - tol && added <= 28 + tol, "plain=\(f2(plain)) spaced=\(f2(spaced)) added=\(f2(added))")
  let tight = m("Spacing", [], -1, 20)
  let removed = plain - tight
  check("\(name) kern -1 narrows by 6..7", removed >= 6 - tol && removed <= 7 + tol, "tight=\(f2(tight)) removed=\(f2(removed))")

  let av = "AVAVAVAVAVAVAVAV"
  let kerned = m(av, [], nil, 20), zero = m(av, [], 0, 20)
  check("\(name) kern 0 disables kerning", zero - kerned > tol, "kerned=\(f2(kerned)) zero=\(f2(zero))")

  let small = m("Spacing", [], nil, 10), smallS = m("Spacing", [], 4, 10)
  let large = m("Spacing", [], nil, 30), largeS = m("Spacing", [], 4, 30)
  check("\(name) spacing independent of font size", abs((largeS - large) - (smallS - small)) <= 2 * tol, "added10=\(f2(smallS - small)) added30=\(f2(largeS - large))")

  let tl = m("1111111111", [.tabularNums, .liningNums], nil, 20), tlS = m("1111111111", [.tabularNums, .liningNums], 2, 20)
  check("\(name) variants + kern 2", (tlS - tl) >= 18 - tol && (tlS - tl) <= 20 + tol, "added=\(f2(tlS - tl))")

  let sc0 = m("Small Caps text", [], nil, 20), sc1 = m("Small Caps text", [.smallCaps], nil, 20)
  print("INFO \(name) small-caps: default=\(f2(sc0)) smallCaps=\(f2(sc1))")
  let on0 = m("0123456789", [.liningNums], nil, 20), on1 = m("0123456789", [.oldstyleNums], nil, 20)
  print("INFO \(name) oldstyle: lining=\(f2(on0)) oldstyle=\(f2(on1))")
}

// TextLine reuse across style changes (core-text renderer path in HybridLabel.showLine).
do {
  let plain = ct("Spacing").0
  let (sw, spacedLine) = ct("Spacing", kern: 4)
  let restored = ct("Spacing", kern: nil, reusing: spacedLine).0
  check("reuse: removing kern restores width", restored == plain, "plain=\(f2(plain)) spaced=\(f2(sw)) restored=\(f2(restored))")
  let (_, zeroLine) = ct("AVAVAVAV", kern: 0)
  let backNil = ct("AVAVAVAV", kern: nil, reusing: zeroLine).0
  check("reuse: kern 0 -> nil restores kerning", backNil == ct("AVAVAVAV").0, "back=\(f2(backNil))")
  let (_, tabLine) = ct("1111111111", [.tabularNums])
  let propAgain = ct("1111111111", [.proportionalNums], reusing: tabLine).0
  let propFresh = ct("1111111111", [.proportionalNums]).0
  check("reuse: variant change reshapes", propAgain == propFresh, "again=\(f2(propAgain)) fresh=\(f2(propFresh))")
  let (_, plainLine) = ct("Spacing")
  let textChanged = ct("Spacing!", kern: 4, reusing: plainLine).0
  check("reuse: text + kern change together", textChanged == ct("Spacing!", kern: 4).0, "w=\(f2(textChanged))")
}

// Font identity after applying variants.
do {
  let baseM = UIFont.systemFont(ofSize: 20, weight: .medium)
  let r1 = FontVariants.apply([.tabularNums], to: baseM)
  let r2 = FontVariants.apply([.tabularNums], to: baseM)
  check("cache returns same font", r1 === r2, "")
  check("point size kept", r1.pointSize == 20, "\(r1.pointSize)")
  print("INFO base medium=\(baseM.fontName) resolved=\(r1.fontName)")
  let wMedium = TextLine(text: "Hello Wor", style: style(r1, nil), reusing: nil)!.size(displayScale: scale).width
  let wMediumBase = TextLine(text: "Hello Wor", style: style(baseM, nil), reusing: nil)!.size(displayScale: scale).width
  check("weight kept (letters same width as medium base)", abs(wMedium - wMediumBase) < 0.01, "resolved=\(f2(wMedium)) base=\(f2(wMediumBase))")
  let empty = FontVariants.apply([], to: baseM)
  check("empty variants returns the base font", empty === baseM, "")
}

print("failures=\(failures)")
exit(failures == 0 ? 0 : 1)
