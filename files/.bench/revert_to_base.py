"""Restore the base listener logic in a disposable worktree (undo only the PR's native changes)."""
import sys
from pathlib import Path

root = Path(sys.argv[1])

def sub(path, old, new):
    p = root / path
    s = p.read_text()
    n = s.count(old)
    if n != 1:
        raise SystemExit(f"{path}: expected 1 match, found {n} for {old!r}")
    p.write_text(s.replace(old, new))

swift = "packages/nitro-ui-renderer/Sources/NitroUIRenderer/Components/TextInput/HybridTextInput.swift"
sub(swift,
    "    // Compare the UTF-16 value so normalization edits are not lost.\n"
    "    let textChanged = !(change.text as NSString).isEqual(to: previousChange.text)\n"
    "    guard textChanged || change != previousChange else { return }\n",
    "    guard change != previousChange else { return }\n")
sub(swift,
    "    if textChanged {\n      emit(change, to: listeners)",
    "    if change.text != previousChange.text || markedTextChanged {\n      emit(change, to: listeners)")
sub(swift,
    "    if textChanged {\n      contentSizeChanged()",
    "    if change.text != previousChange.text {\n      contentSizeChanged()")

kt = "packages/nitro-ui-renderer/android/src/main/java/com/margelo/nitro/renderer/HybridTextInput.kt"
sub(kt,
    "    if (change.text != old.text) {\n      val current = textListeners",
    "    if (change.text != old.text || markedChanged) {\n      val current = textListeners")
print("Restored base listener logic in", root)
