# List JavaScript cost guard

`guard.ts` compares the JavaScript cost of the renderer's `ListDataSource` between two checkouts. It measures `replaceData` with and without comparators at 1,000 and 10,000 rows, through the public `createListDataSource` only.

Release builds compile framework code to native code with Static Hermes. Timings from Bun's JIT do not predict that code, so the guard compiles [`benchmark.ts`](benchmark.ts) with `shermes` and the Release flags from the bundler. It builds one binary per case and checkout. Each binary does a fixed amount of work. The guard runs the base and head binaries alternately and compares the medians of their CPU time, which stays stable while other jobs use the machine. A case fails when the head needs over 25% more CPU time than the base.

The `List JS cost under Static Hermes` job runs it on every pull request. Two builds of the same revision differ by a few percent, so the guard catches large regressions such as a new lookup over the whole list. The phone suite measures smaller changes, and it alone covers native diffing, layout and cell binding. The [renderer tests](../../../packages/nitro-ui-renderer/test/list-work.test.tsx) count native calls and row renders exactly. They also cover the snapshot comparison inside `List`, which the guard does not time: an equivalent replacement must cause no native call and no row render.

## Running it locally

The compilers in `packages/nitro-hermes/compilers` cannot link an executable. Build a host Hermes from the pinned sources once. It takes a few minutes.

```sh
git submodule update --init --depth 1 packages/nitro-hermes/hermes
cmake -S packages/nitro-hermes/hermes -B ../hermes-host -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DHERMES_ENABLE_TEST_SUITE=OFF -DHERMES_ENABLE_DEBUGGER=OFF
cmake --build ../hermes-host --target shermes shermes_console hermesvm
```

Then compare this checkout against a checkout of the base revision.

```sh
git worktree add ../list-js-base origin/main
bun scripts/performance/list-js/guard.ts --base ../list-js-base --shermes ../hermes-host/bin/shermes
```

`--rounds` sets the number of runs per binary and `--threshold` the accepted increase in percent.

On Linux, add `-DHERMES_ENABLE_INTL=OFF` to the configure step, as the CI job does.
