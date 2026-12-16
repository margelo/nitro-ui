set -uo pipefail
E=${EVIDENCE_DIR:-.review-evidence}; mkdir -p "$E"
SRC=packages/nitro-ui-renderer/android/src/main/java/com/margelo/nitro/renderer
/tmp/kt/kotlinc/bin/kotlinc -include-runtime -d /tmp/probe.jar "$SRC/TextMeasurement.kt" "$SRC/LayoutNode.kt" .review-fixture/stubs/*.kt .review-fixture/TextMeasureProbe.kt > "$E/compile.log" 2>&1 || { echo COMPILE_FAILED; tail -30 "$E/compile.log"; exit 2; }
java -cp /tmp/probe.jar com.margelo.nitro.renderer.TextMeasureProbeKt 2>&1 | tee "$E/probe.txt"