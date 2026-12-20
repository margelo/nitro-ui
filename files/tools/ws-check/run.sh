#!/bin/bash
set -u
E=${EVIDENCE_DIR:-/tmp/ev}; mkdir -p "$E"
D=tools/ws-check
B=$(mktemp -d)
F=packages/nitro-networking/Sources/NitroUINetworking/WebSocketURL.swift
C=packages/nitro-networking/third-party/nitro-fetch/WebSocketConnection.cpp
git rev-parse --short HEAD 2>/dev/null | sed 's/^/rev=/'
sed -e '/import NitroModules/d' -e 's/^internal import/import/' "$F" > "$B/WebSocketURL.swift"
if ! swiftc -o "$B/ios" "$D/stub.swift" "$B/WebSocketURL.swift" "$D/main.swift" > "$E/swiftc.log" 2>&1; then echo SWIFTC_FAILED; tail -20 "$E/swiftc.log"; exit 2; fi

echo '== iOS parse =='
"$B/ios" list "$D/urls.txt" | tee "$E/ios.txt"

echo '== iOS URLSession.webSocketTask =='
for u in 'ws://127.0.0.1:9876/ws/echo' 'WS://127.0.0.1:9876/ws/echo' 'WSS://example.com/socket' 'wSs://Example.COM:8443/a/b?x=Y%20z' 'WS://[::1]:9876/ws'; do
  "$B/ios" task "$u" > "$B/task.out" 2>&1; rc=$?
  echo "task rc=$rc url=$u"
  grep -E 'TASK_OK|only be created|Terminating app' "$B/task.out" | head -2
  cat "$B/task.out" >> "$E/task.log"
done

echo '== Android validateUrl =='
awk '/^struct ParsedUrl/{p=1} /^static bool hasScheme/{p=0} p' "$C" > "$D/extracted.inc"
awk '/^void WebSocketConnection::validateUrl/{p=1} p{print} p&&/^}/{exit}' "$C" >> "$D/extracted.inc"
grep -c validateUrl "$D/extracted.inc" | sed 's/^/validateUrl_lines=/'
if ! clang++ -std=c++20 -o "$B/android" "$D/android_main.cpp" -I"$D" > "$E/clang.log" 2>&1; then echo CLANG_FAILED; tail -20 "$E/clang.log"; exit 2; fi
"$B/android" "$D/urls.txt" | tee "$E/android.txt"

echo '== accept/reject divergence (iOS vs Android) =='
diff <(cut -f1,2 "$E/ios.txt") <(cut -f1,2 "$E/android.txt") && echo 'NO_DIVERGENCE'
exit 0
