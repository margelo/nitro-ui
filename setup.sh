set -e
SRC=packages/nitro-ui-widgets/extension/NitroWidgetConfiguration.swift
mkdir -p deadline_fixture
{ echo 'import Foundation';
  sed -n '/^\/\/\/ Returns the operation.s result/,/^\/\/\/ Placeholders JavaScript rendered/p' "$SRC";
  sed -n '/^struct WidgetRenderError/,/^}/p' "$SRC"; } > deadline_fixture/extracted.swift
wc -l deadline_fixture/extracted.swift
grep -q 'func withDeadline' deadline_fixture/extracted.swift || { echo 'extraction empty: withDeadline not in this revision'; exit 1; }
xcrun swiftc --version