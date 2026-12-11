set -euo pipefail
bun install --ignore-scripts
P=packages/bundler/perf-nitrostyles
rm -rf "$P/base-css" "$P/out"
mkdir -p "$P/base-css"
cp -r packages/nitro-ui-css/src "$P/base-css/src"
patch -R --no-backup-if-mismatch -i "$P/styles.pr.patch" "$P/base-css/src/styles.ts"
if grep -q PRECOMPILED_DYNAMIC "$P/base-css/src/styles.ts"; then echo 'revert failed' >&2; exit 1; fi
bun --version