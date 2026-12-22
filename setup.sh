set -euo pipefail
B=/tmp/nui-bench
if ! grep -q 'unicodeScalars.firstIndex' packages/nitro-ui-renderer/Sources/NitroUIRenderer/Components/TextLine.swift; then
  echo "Base checkout: the paired comparison builds both arms in the head job (baseline = head minus PR diff). Nothing to set up here."
  exit 0
fi
rm -rf "$B"; mkdir -p "$B"
git worktree prune || true
git worktree add --detach "$B/candidate" HEAD
git worktree add --detach "$B/baseline" HEAD
python3 .bench/revert_first_line.py "$B/baseline/packages/nitro-ui-renderer/Sources/NitroUIRenderer/Components/TextLine.swift"
git -C "$B/baseline" -c user.name=bench -c user.email=bench@localhost commit -q -am "bench: baseline firstLine via Character.isNewline"
git -C "$B/baseline" diff HEAD~1 --stat
echo "candidate $(git -C "$B/candidate" rev-parse HEAD)  baseline $(git -C "$B/baseline" rev-parse HEAD)"
echo "ARCHS = $(uname -m)" > "$B/simulator.xcconfig"
export XCODE_XCCONFIG_FILE="$B/simulator.xcconfig"
app="apps/example/.nitro/build/Build/Products/Release-iphonesimulator/NitroUI Example.app"
for arm in baseline candidate; do
  r="$B/$arm"
  git -C "$r" submodule update --init --recursive > "$B/submodules-$arm.log" 2>&1
  python3 scripts/performance/ios/harness/stage.py "$r" --arm "$arm"
  (cd "$r" && bun install && cd apps/example && bun run nitro-ui ios --release --build-only) > "$B/build-$arm.log" 2>&1 || { tail -150 "$B/build-$arm.log"; exit 1; }
  test -f "$r/$app/main.hbc"
  echo "Built $arm Release app"
done
xcrun swiftc -O .bench/FirstLineBench.swift -o "$B/firstline-bench"
echo "Setup complete"