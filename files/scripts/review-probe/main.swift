import Foundation

// Copies of the generated value types (Equatable synthesized like nitrogen's).
struct TextRange: Equatable, Hashable { let start: Double; let end: Double }
struct TextInputChange: Equatable, Hashable {
  let text: String
  let selectedTextRange: TextRange?
  let markedTextRange: TextRange?
}

struct Emitted: Equatable, CustomStringConvertible {
  var text = 0, selection = 0, layout = 0
  var description: String { "text=\(text) selection=\(selection) layout=\(layout)" }
}

// Head HybridTextInput.didChange decision logic, verbatim predicates.
func head(_ change: TextInputChange, _ previousChange: TextInputChange) -> Emitted {
  var e = Emitted()
  let textChanged = !(change.text as NSString).isEqual(to: previousChange.text)
  guard textChanged || change != previousChange else { return e }
  let markedTextChanged = change.markedTextRange != previousChange.markedTextRange
  if textChanged { e.text += 1 }
  if change.selectedTextRange != previousChange.selectedTextRange || markedTextChanged { e.selection += 1 }
  if textChanged { e.layout += 1 }
  return e
}

// Base HybridTextInput.didChange decision logic.
func base(_ change: TextInputChange, _ previousChange: TextInputChange) -> Emitted {
  var e = Emitted()
  guard change != previousChange else { return e }
  let markedTextChanged = change.markedTextRange != previousChange.markedTextRange
  if change.text != previousChange.text || markedTextChanged { e.text += 1 }
  if change.selectedTextRange != previousChange.selectedTextRange || markedTextChanged { e.selection += 1 }
  if change.text != previousChange.text { e.layout += 1 }
  return e
}

func cocoa(_ s: String) -> String { NSMutableString(string: s) as String }
func r(_ a: Double, _ b: Double) -> TextRange { TextRange(start: a, end: b) }

struct Case { let name: String; let old: TextInputChange; let new: TextInputChange; let expectHead: Emitted }

let angstromSign = "\u{212B}"; let aRing = "\u{00C5}"
let longPrefix = "Measurement in units: "
var cases: [Case] = []
for (label, mk) in [("native", { (s: String) in s }), ("cocoa", cocoa)] {
  cases.append(Case(name: "\(label) composition start HANNO",
    old: .init(text: mk("HANNO"), selectedTextRange: r(5,5), markedTextRange: nil),
    new: .init(text: mk("HANNO"), selectedTextRange: r(5,5), markedTextRange: r(0,5)),
    expectHead: Emitted(text: 0, selection: 1, layout: 0)))
  cases.append(Case(name: "\(label) composition end HANNO",
    old: .init(text: mk("HANNO"), selectedTextRange: r(5,5), markedTextRange: r(0,5)),
    new: .init(text: "HANNO", selectedTextRange: r(5,5), markedTextRange: nil),
    expectHead: Emitted(text: 0, selection: 1, layout: 0)))
  cases.append(Case(name: "\(label) composition non-ASCII unchanged",
    old: .init(text: mk("Zo\u{00EB} caf\u{00E9} \u{65E5}\u{672C}"), selectedTextRange: r(11,11), markedTextRange: nil),
    new: .init(text: "Zo\u{00EB} caf\u{00E9} \u{65E5}\u{672C}", selectedTextRange: r(11,11), markedTextRange: r(9,11)),
    expectHead: Emitted(text: 0, selection: 1, layout: 0)))
  cases.append(Case(name: "\(label) NFC U+212B->U+00C5 same selection",
    old: .init(text: mk(angstromSign), selectedTextRange: r(1,1), markedTextRange: nil),
    new: .init(text: aRing, selectedTextRange: r(1,1), markedTextRange: nil),
    expectHead: Emitted(text: 1, selection: 0, layout: 1)))
  cases.append(Case(name: "\(label) NFC long U+212B->U+00C5 same selection",
    old: .init(text: mk(longPrefix + angstromSign), selectedTextRange: r(23,23), markedTextRange: nil),
    new: .init(text: longPrefix + aRing, selectedTextRange: r(23,23), markedTextRange: nil),
    expectHead: Emitted(text: 1, selection: 0, layout: 1)))
  cases.append(Case(name: "\(label) NFC e+U+0301->U+00E9 caret 2->1",
    old: .init(text: mk("e\u{0301}"), selectedTextRange: r(2,2), markedTextRange: nil),
    new: .init(text: "\u{00E9}", selectedTextRange: r(1,1), markedTextRange: nil),
    expectHead: Emitted(text: 1, selection: 1, layout: 1)))
  cases.append(Case(name: "\(label) identical text, caret move",
    old: .init(text: mk("Zo\u{00EB} caf\u{00E9} long enough string"), selectedTextRange: r(1,1), markedTextRange: nil),
    new: .init(text: "Zo\u{00EB} caf\u{00E9} long enough string", selectedTextRange: r(3,3), markedTextRange: nil),
    expectHead: Emitted(text: 0, selection: 1, layout: 0)))
  cases.append(Case(name: "\(label) identical everything",
    old: .init(text: mk("HANNO"), selectedTextRange: r(5,5), markedTextRange: nil),
    new: .init(text: "HANNO", selectedTextRange: r(5,5), markedTextRange: nil),
    expectHead: Emitted(text: 0, selection: 0, layout: 0)))
  cases.append(Case(name: "\(label) typed edit HANNO->HANNOX",
    old: .init(text: mk("HANNO"), selectedTextRange: r(5,5), markedTextRange: nil),
    new: .init(text: "HANNOX", selectedTextRange: r(6,6), markedTextRange: nil),
    expectHead: Emitted(text: 1, selection: 1, layout: 1)))
  cases.append(Case(name: "\(label) provisional marked edit",
    old: .init(text: mk("HANNO"), selectedTextRange: r(5,5), markedTextRange: r(4,5)),
    new: .init(text: "HANNP", selectedTextRange: r(5,5), markedTextRange: r(4,5)),
    expectHead: Emitted(text: 1, selection: 0, layout: 1)))
}

var failures = 0
for c in cases {
  let h = head(c.new, c.old), b = base(c.new, c.old)
  let ok = h == c.expectHead
  if !ok { failures += 1 }
  print("\(ok ? "PASS" : "FAIL") \(c.name): head{\(h)} expected{\(c.expectHead)} base{\(b)}")
}
print("\(cases.count - failures)/\(cases.count) head expectations met")
exit(failures == 0 ? 0 : 1)
