set -euo pipefail
B=/tmp/nitro-bench
rm -rf "$B"
mkdir -p "$B/base/specs" "$B/head/specs"
cp .bench/package.json .bench/bench.ts "$B/"
for v in base head; do
  cp packages/nitro-networking/src/AbortController.ts packages/nitro-networking/src/Headers.ts "$B/$v/"
  cp .bench/mock-index.ts "$B/$v/index.ts"
  cp .bench/mock-FetchCancellation.nitro.ts "$B/$v/specs/FetchCancellation.nitro.ts"
done
cp packages/nitro-networking/src/fetch.ts "$B/head/fetch.ts"
cp .bench/base-fetch.ts "$B/base/fetch.ts"
# sanity: head has the fix, base does not
grep -q 'private removeAbortListener' "$B/head/fetch.ts"
! grep -q 'this.removeAbortListener' "$B/base/fetch.ts"
cd "$B" && bun install --no-save