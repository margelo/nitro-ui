#!/usr/bin/env bash
set -u
export PATH="$HOME/.bun/bin:$PATH"
E="${EVIDENCE_DIR:-/tmp/evidence}"
mkdir -p "$E"
ROOT=$(pwd)
echo "bun $(bun --version); clang: $(command -v clang || echo MISSING); submodule status:"; git submodule status 2>&1 | head -5

step() { local name=$1; shift; local dir=$1; shift; (cd "$ROOT/$dir" && "$@") >"$E/$name.log" 2>&1; local rc=$?; echo "== $name exit=$rc"; tail -n 25 "$E/$name.log"; return $rc; }

step install . bun install --frozen-lockfile --ignore-scripts || { echo 'install failed'; exit 2; }

# ffigen job (independent of the hermes build step, as in CI)
step ffigen-test packages/nitro-ffigen bun run test; FF=$?

# bundler job
step hermes-build . bun run --filter nitro-hermes build; HB=$?
ls -la packages/nitro-hermes/compilers/linux-x64/bin 2>&1 | head
step bundler-test packages/bundler bun run test; BT=$?

echo "SUMMARY ffigen-test=$FF hermes-build=$HB bundler-test=$BT"
[ $FF -eq 0 ] && [ $HB -eq 0 ] && [ $BT -eq 0 ]
