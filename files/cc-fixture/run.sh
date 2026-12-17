#!/usr/bin/env bash
set -u
EV="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$EV"
cd "$(dirname "$0")"
G=../apps/example/android/gradlew
$G -p . --configuration-cache --stacktrace images > "$EV/run1.log" 2>&1
echo "run1 exit=$?"
grep -m4 -E "invocation of 'Task.project'|Configuration cache entry|problem|BUILD (SUCCESSFUL|FAILED)|Cannot convert" "$EV/run1.log"
rm -rf build/out
$G -p . --configuration-cache --stacktrace images > "$EV/run2.log" 2>&1
echo "run2 exit=$?"
grep -m4 -E "Reusing configuration cache|Configuration cache entry|invocation of 'Task.project'|BUILD (SUCCESSFUL|FAILED)|Cannot convert" "$EV/run2.log"
echo "--- output files"
(cd build/out 2>/dev/null && find . -type f | sort) || echo "no build/out"
echo "--- keep file"
cat build/out/raw/com_margelo_nitroui_assets.xml 2>/dev/null || echo "no keep file"
echo
echo "--- checks"
fail=0
[ -f build/out/drawable/icon.xml ] && grep -q "<vector" build/out/drawable/icon.xml && echo "PASS icon.xml is vector" || { echo "FAIL icon.xml"; fail=1; }
[ ! -e build/out/drawable/._icon.xml ] && echo "PASS hidden svg skipped" || { echo "FAIL hidden svg converted"; fail=1; }
[ ! -e build/out/drawable-mdpi/._photo.png ] && echo "PASS hidden png not copied" || { echo "FAIL hidden png copied"; fail=1; }
[ -f build/out/drawable-mdpi/photo.png ] && echo "PASS photo copied" || { echo "FAIL photo missing"; fail=1; }
grep -q "@drawable/photo" build/out/raw/com_margelo_nitroui_assets.xml 2>/dev/null && grep -q "@font/brand" build/out/raw/com_margelo_nitroui_assets.xml && ! grep -q "@drawable/\._" build/out/raw/com_margelo_nitroui_assets.xml && echo "PASS keep list" || { echo "FAIL keep list"; fail=1; }
echo "checks fail=$fail"
