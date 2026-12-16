set -uo pipefail
export PATH="$HOME/.local/bin:$PATH"
if command -v clang >/dev/null; then export CC=clang CXX=clang++; fi
echo '=== Default workload (claimed case), 20 alternating rounds per revision ==='
bun scripts/performance/js/run.ts --base /tmp/nitro-base --shermes /tmp/hermes-host/bin/shermes --rounds 20 || echo "default run exit $?"
echo '=== Full matrix (extended cases), 10 alternating rounds per revision ==='
bun scripts/performance/js/run.ts --base /tmp/nitro-base --shermes /tmp/hermes-host/bin/shermes --rounds 10 --full || echo "full run exit $?"
echo '=== Environment ==='
echo 'Samples: 20 rounds per revision (default), 10 per revision (--full); median CPU user time per call, Static Hermes with Release compiler flags'
uname -a
nproc
lscpu | grep -E 'Model name|^CPU\(s\)' || true
bun --version
/tmp/hermes-host/bin/shermes -version 2>&1 | head -5 || true
${CC:-cc} --version | head -1
git -C packages/nitro-hermes/hermes rev-parse HEAD || true
git rev-parse HEAD || true