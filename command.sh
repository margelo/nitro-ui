set -e
for i in 1 2 3; do echo "=== author benchmark run $i ==="; bun scripts/performance/ota-patch-benchmark.ts; done
echo '=== independent verification ==='
bun bench/ota-verify.ts
echo '=== environment ==='
uname -a
nproc
bun --version
cat packages/nitro-hermes/compilers/linux-x64/bin/version || true
git rev-parse HEAD || true