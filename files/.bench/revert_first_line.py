"""Restore the pre-PR firstLine implementation in a disposable checkout. Exit 3 if the PR code is absent."""
import sys
from pathlib import Path

path = Path(sys.argv[1])
source = path.read_text()
start_marker = "    // Every newline starts at a scalar boundary"
end_marker = "    }) else { return text }\n"
if start_marker not in source:
    print("PR firstLine not present in this checkout")
    sys.exit(3)
start = source.index(start_marker)
end = source.index(end_marker, start) + len(end_marker)
old = "    guard let lineBreak = text.firstIndex(where: \\.isNewline) else { return text }\n"
source = source[:start] + old + source[end:]
assert "unicodeScalars" not in source
path.write_text(source)
print("Baseline firstLine restored:")
for line in source.splitlines():
    if "lineBreak" in line:
        print("  " + line.strip())
