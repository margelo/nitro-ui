set +e
EV="${EVIDENCE_DIR:-/tmp/ev}"; mkdir -p "$EV" build
F=packages/nitro-ui-renderer/Sources/NitroUIRenderer/Gestures/HybridGestureRecognizer.swift
N=packages/nitro-ui-navigation/Sources/NitroUINavigation/HybridNavigationScreen.swift
swiftc -swift-version 5 -O fixture/basetrap.swift -o build/basetrap > "$EV/basetrap-build.txt" 2>&1 || { echo 'basetrap build failed'; tail -5 "$EV/basetrap-build.txt"; exit 2; }
for x in 3.7 nan inf 1e300; do if ./build/basetrap $x >/dev/null 2>&1; then rc=0; else rc=$?; fi; echo "old Int(_:) with $x: exit $rc"; done
if ! grep -q '^func gestureCount' $F; then echo 'base: gestureCount not present (expected on base)'; grep -n 'Int(newValue)' packages/nitro-ui-renderer/Sources/NitroUIRenderer/Gestures/*.swift | head; grep -n 'Int(index)' $N | head; exit 0; fi
{ echo 'import Foundation'; echo 'struct RuntimeError: Error { let message: String; init(_ m: String) { message = m } }';
  awk '/^func gestureCount/{p=1} p{print} p&&/^}/{exit}' $F;
  awk '/private func detentIndex/{p=1} p{print} p&&/^  }/{exit}' $N | sed 's/private func/func/';
  echo 'func validate(_ sheetInitialDetentIndex: Double?, _ detents: [Double]) throws {';
  awk '/if let index = sheetInitialDetentIndex, index != -1/{p=1} p{print} p&&/^    }/{exit}' $N;
  echo '}';
  echo 'func initialIndex(_ sheetInitialDetentIndex: Double?, count: Int) -> Int {';
  grep 'let index = detentIndex(sheetInitialDetentIndex ?? 0) ?? 0' $N;
  echo '  return index == -1 ? count - 1 : index'; echo '}'; } > build/extracted.swift
cp build/extracted.swift "$EV/extracted.swift"
cp fixture/main.swift build/main.swift
swiftc -swift-version 5 -O build/extracted.swift build/main.swift -o build/probe > "$EV/build.txt" 2>&1 || { echo 'probe build failed'; tail -20 "$EV/build.txt"; exit 2; }
./build/probe > "$EV/probe.txt" 2>&1; rc=$?
grep -E '^FAIL|^failures' "$EV/probe.txt"; echo "PASS lines: $(grep -c '^PASS' "$EV/probe.txt")"; echo "probe exit $rc"
exit $rc