cd apps/example
udid=$(xcrun simctl list devices available -j | python3 -I -c 'import json,sys
d=json.load(sys.stdin)["devices"]
c=[(rt,x["udid"]) for rt,v in d.items() if "iOS" in rt for x in v if x["name"].startswith("iPhone")]
c.sort()
print(c[-1][1])')
echo "device=$udid"
bun run test:ios --skip-build --device "$udid" --test-timeout 15000 navigation-initial-modal > "$EVIDENCE_DIR/harness.log" 2>&1
status=$?
tail -60 "$EVIDENCE_DIR/harness.log"
echo "exit=$status"
exit $status