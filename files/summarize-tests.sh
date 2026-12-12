#!/usr/bin/env bash
# Prints one line per testcase from JUnit XML files: PASS/FAIL name [message]
for f in "$@"; do
  [ -f "$f" ] || continue
  grep -o '<testsuite [^>]*' "$f" | sed -E 's/.*name="([^"]*)".*tests="([0-9]+)".*failures="([0-9]+)".*errors="([0-9]+)".*/SUITE \1 tests=\2 failures=\3 errors=\4/'
  awk '
    /<testcase / { match($0, /name="[^"]*"/); name=substr($0, RSTART+6, RLENGTH-7); failed=0; open=1; if ($0 ~ /\/>[[:space:]]*$/) { print "PASS " name; open=0 } next }
    open && /<failure/ { match($0, /message="[^"]*"/); msg=substr($0, RSTART+9, RLENGTH-10); print "FAIL " name " :: " substr(msg,1,160); failed=1; next }
    open && /<\/testcase>/ { if (!failed) print "PASS " name; open=0 }
  ' "$f"
done
