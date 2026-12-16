set -e
mkdir -p "${EVIDENCE_DIR:-/tmp/ev}" build
F=packages/nitro-ui-renderer/Sources/NitroUIRenderer/Gestures/HybridGestureRecognizer.swift
N=packages/nitro-ui-navigation/Sources/NitroUINavigation/HybridNavigationScreen.swift
{ echo 'import Foundation'; echo 'struct RuntimeError: Error { let message: String; init(_ m: String) { message = m } }';
  awk '/^func gestureCount/{p=1} p{print} p&&/^}/{exit}' $F;
  awk '/private func detentIndex/{p=1} p{print} p&&/^  }/{exit}' $N | sed 's/private func/func/';
  echo 'func validate(_ sheetInitialDetentIndex: Double?, _ detents: [Double]) throws {';
  awk '/if let index = sheetInitialDetentIndex, index != -1/{p=1} p{print} p&&/^    }/{exit}' $N;
  echo '}';
  echo 'func initialIndex(_ sheetInitialDetentIndex: Double?, count: Int) -> Int {';
  grep 'let index = detentIndex(sheetInitialDetentIndex ?? 0) ?? 0' $N;
  echo '  return index == -1 ? count - 1 : index'; echo '}'; } > build/extracted.swift
cp build/extracted.swift "${EVIDENCE_DIR:-/tmp/ev}/extracted.swift"
cat build/extracted.swift
cp fixture/main.swift build/main.swift
swiftc -O build/extracted.swift build/main.swift -o build/probe 2>&1 | tail -20
./build/probe 2>&1 | tee "${EVIDENCE_DIR:-/tmp/ev}/probe.txt"