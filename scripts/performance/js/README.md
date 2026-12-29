# JS performance tests

This suite compares the cost of framework JavaScript between two checkouts, normally a pull request's base and head. The `JS performance tests` job runs it on every pull request.

## What it measures

Release builds compile framework code to native code with Static Hermes. Timings from Bun's JIT do not predict that code. [`run.ts`](run.ts) therefore compiles every case with `shermes` and the bundler's Release flags, once against the base checkout's framework module and once against the head's. Each binary does a fixed amount of work. The runner executes base and head binaries alternately and compares the medians of their CPU time, which stays stable while other jobs use the machine. A case fails when the head needs over 25% more CPU time than the base.

Two builds of the same revision differ by a few percent. The suite catches large regressions, such as a new pass over a whole collection.

## What it cannot see

The binaries contain no native views. The repository has two kinds of benchmark, and this one fits the cost of framework JavaScript alone. Anything that involves native work, layout, cell binding or presented frames needs a scenario in the [Release harness on devices](../README.md), with [`scenarios`](../scenarios) as examples. The harness also measures changes smaller than the limit here. Counts of native calls and renders belong in package tests, such as the [List count tests](../../../packages/nitro-ui-renderer/test/list-work.test.tsx).

## Adding a case

Each area of framework code has one file in [`cases`](cases). Add cases to an existing area, or create `cases/<name>.ts` with a default export and register it under the same name in [`cases/index.ts`](cases/index.ts). The runner needs no changes. [`cases/list.ts`](cases/list.ts) is the model.

A case must follow these rules:

- Use public API only. A case that reaches into internals breaks when the implementation moves, and it forces exports that exist only for the benchmark.
- Do a fixed amount of work per run. Set `calls` so the operation dominates process startup and input creation. A few hundred milliseconds per run is enough.
- Build deterministic input in `prepare`. No randomness, clocks, I/O or environment.
- Keep the area's `module` a single framework file that both revisions can provide. The base checkout has no installed dependencies.

A case for code that is new on the head cannot run on the base. The runner then lists it as `cannot run` and `not compared` in the report and adds a warning to the job. It never drops a case silently. A case that fails on the head fails the job.

## Running it locally

The compilers in `packages/nitro-hermes/compilers` cannot link an executable. Build a host Hermes from the pinned sources once. It takes a few minutes. On Linux, add `-DHERMES_ENABLE_INTL=OFF` to the configure step, as the CI job does.

```sh
git submodule update --init --depth 1 packages/nitro-hermes/hermes
cmake -S packages/nitro-hermes/hermes -B ../hermes-host -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DHERMES_ENABLE_TEST_SUITE=OFF -DHERMES_ENABLE_DEBUGGER=OFF
cmake --build ../hermes-host --target shermes shermes_console hermesvm
```

Then compare this checkout against a checkout of the base revision.

```sh
git worktree add ../js-performance-base origin/main
bun scripts/performance/js/run.ts --base ../js-performance-base --shermes ../hermes-host/bin/shermes
```

`--rounds` sets the number of runs per binary and `--threshold` the accepted increase in percent.

## Comparing Hermes enumeration policies

The standalone enumeration benchmark compares two engine builds. The regular PR suite uses one engine for both checkouts, so it cannot measure an allocator change. Build the same input once and run it with each host compiler.

```sh
bun build scripts/performance/js/enumeration.ts --outfile /tmp/nitro-enumeration.js
../hermes-base/bin/shermes -O -exec /tmp/nitro-enumeration.js
../hermes-head/bin/shermes -O -exec /tmp/nitro-enumeration.js
```

Each row reports elapsed milliseconds for 1,000,000 iterations after warmup. The benchmark checks the sum and runs the cases in both orders. It covers dense arrays and plain objects with zero, one or six own keys. Use the Release screen replacement scenario on Android to measure contention with concurrent GC under native memory pressure.
