# Verification and performance

Choose checks for the changed behavior. New tests, fixtures, and benchmark programs stay in a scratch directory outside the repository unless the user changes the policy in `AGENTS.md`. Preserve and use existing checks. Temporary checks still need meaningful assertions and reproducible commands.

For documentation or skills alone, check metadata, links, source references, and realistic use. No native rebuild or spec generation is needed.

## Generator and TypeScript changes

From the repository root, with dependencies installed:

```sh
bun run --cwd packages/nitrogen typecheck
bun run --cwd packages/nitrogen build
```

For generated output changes, regenerate the affected package after building Nitrogen, for example:

```sh
bun run --cwd packages/react-nitro-core specs
```

The other current consumers with a `specs` script are `react-nitro-networking` and `react-nitro-renderer`. `bun run specs` builds Nitrogen and regenerates all package specs. Use that when the change affects all consumers. Inspect generated diffs, including imports, empty bodies, and whitespace. For a generator refactor intended to preserve output, compare output before and after.

`bun run typecheck` checks the workspace. Use it when a change crosses package boundaries. TypeScript checks do not establish that generated Swift or C++ compiles. An iOS build does not validate Kotlin/Android output; check the current Android support in `packages/nitrogen/src/nitrogen.ts` before promising end-to-end Android validation.

## Native changes

Read the manifests for the selected toolchain and flags. Current Nitro packages use Swift tools 6.4, Swift/C++ interoperability, and C++20; Hermes has its own settings. Use the selected Xcode toolchain rather than assuming a command-line Swift installation matches it.

For the bridge package on macOS:

```sh
swift_build_dir=$(mktemp -d /tmp/react-nitro-swift-build.XXXXXX)
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcrun swift build \
  --package-path packages/nitro-modules-swift-bridge \
  --scratch-path "$swift_build_dir"
```

Adapt `DEVELOPER_DIR` to the installed Xcode. To validate generated app bindings, build a consuming target. From the repository root, an iOS simulator check is:

```sh
derived_data_dir=$(mktemp -d /tmp/react-nitro-derived-data.XXXXXX)
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcodebuild \
  -project 'apps/React Nitro Example/React Nitro Example.xcodeproj' \
  -scheme 'React Nitro Example' \
  -configuration Debug \
  -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$derived_data_dir" \
  'ARCHS=arm64 x86_64' ONLY_ACTIVE_ARCH=NO CODE_SIGNING_ALLOWED=NO build
```

Choose architectures supported by the available SDK and relevant to the change. Record which were actually built. A simulator build does not establish device performance or Android behavior.

For templates, compile concrete instantiations of the affected types. Building a library without callers may never instantiate the broken path. For structural-wrapper selection changes, use two modules wrapping the same structural C++ type. For dependency or header changes, compile the affected producer-consumer path with the supported include order. Ordinary declaration headers must declare their own dependencies; native converter headers requiring Swift metadata must be checked with that preamble.

For external dependencies, cover affected routes through properties, parameters, returns, nested containers, callbacks, or inheritance. Verify foreign converters are emitted only by their owner. For Swift visibility, compile exported signatures and body-only dependencies with the manifest's import-visibility features enabled.

Useful converter checks depend on the edit: nested optional states, empty containers, counted strings with embedded nulls, native and JS callback dispatch, promise resolution/rejection, or malformed enum values. Run both debug and release when `NITRO_DEBUG` behavior changes. Release fixtures must use checks that remain active with `NDEBUG`.

## Performance questions

Readable code can still add allocations, ownership traffic, or dispatch. Measure the changed operation and a representative complete conversion. For Swift dictionary cursor changes, separate traversal cost from `toJSI` with a real runtime; a fake JSI object cannot establish Hermes costs.

- Compare old and new implementations under the same optimized toolchain, flags, input data, and runtime. Keep data construction outside the timed region unless construction is the operation being measured.
- Validate results outside timing and ensure the compiler cannot discard the work. Warm up both paths, collect repeated paired samples, and alternate or randomize their order.
- Include empty, small, and larger containers when setup costs and per-element work may differ. For strings, cover both short and heap-backed values.
- Record allocations and copies when relevant. A Swift wrapper or `.get()` can produce an owned value; `const&` at the next call does not eliminate its creation.
- Report absolute times, relative changes, sample variability, hardware, compiler versions, and what the measurement excludes. Label sample percentiles as variability, not confidence intervals.

Keep benchmark sources, raw results, and reproduction commands together outside the repository. A background subagent can run independent measurements while implementation continues. Do not change production semantics merely to improve a benchmark without addressing the requested behavior.

### Build and runtime measurements

Moving code out of headers can change clean-build cost, incremental-build cost,
and runtime optimization differently. Measure the metric the user asked about.
Use the same compiler, configuration, architecture, optimization/LTO settings,
and workload for both revisions. Distinguish compilation, linking, and execution.

A small fixture with extra translation units does not establish the effect on a large module. For widely reused types, include multiple consumers and repeated signatures.

## Reporting

State what passed and what was not exercised. Preserve a reproducer for compiler failures and compare against the base revision or an equivalent raw-header setup. If it also fails on the base, report that evidence separately from the change. Do not suppress diagnostics or expand the PR into unrelated compiler work just to claim a passing check. Do not claim a runtime check from a compile or a native build from TypeScript typechecking. Once the relevant checks pass, repeat them only when a subsequent change or unresolved concern warrants it.
