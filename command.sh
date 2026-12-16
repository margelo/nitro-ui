set -o pipefail
mkdir -p "$EVIDENCE_DIR"
cd deadline_fixture
cp extracted.swift "$EVIDENCE_DIR/extracted.swift"
# main.swift must be the top-level file
cat tests.swift > main.swift
xcrun swiftc -swift-version 5 -strict-concurrency=minimal -Onone -o deadline_test extracted.swift main.swift 2>&1 | tee "$EVIDENCE_DIR/compile.log" | tail -20
./deadline_test 2>&1 | tee "$EVIDENCE_DIR/run.log"
echo "exit=$?"