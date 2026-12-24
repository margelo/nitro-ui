# Typed reconciler experiment

Does `react-reconciler` get faster when Static Hermes compiles it with type information?

A release build compiles the framework, including `react-reconciler`, to native code with `shermes`, without
types. This experiment ports a slice of the reconciler to typed classes and measures it in the same setup:
the reconciler as a native unit, the app as untyped bytecode, both in one Hermes runtime.

## Layout

- `variants/`: one reconciler slice per folder. Each exports `jsx`, `createRoot`, `render`, `releaseRoot`,
  `useState`, `useMemo`. Names and structure follow react-reconciler 0.34.
- `app/main.js`: untyped components, a correctness check against a real host tree, and five scenarios
  (mount, mount after releasing the previous tree, update all items, update one item, reorder a keyed list)
  over 1,000 list items.
- `hermesTypes.mjs`: Rolldown plugin that carries TypeScript annotations through bundling as Flow
  annotations, which is what `shermes -typed -parse-flow` reads.
- `host.cpp`: loads the native unit with `evaluateSHUnit`, then runs the app bytecode. The runtime is
  configured like `nitro-ui-runtime`. It reports main thread CPU time and garbage collector statistics.
- `hermes-patches/`: changes to the Hermes VM that the `+patched` configurations measure.
- `bench.mjs`: builds every variant and configuration, checks that all of them perform the same host
  operations, and prints median and fastest times. Runs on this Mac or on a connected Android device.

## Running

```sh
git submodule update --init packages/nitro-hermes/hermes
bun install
cd experiments/typed-reconciler
./build-hermes.sh /tmp/hermes-typed
./build-hermes.sh --patched /tmp/hermes-typed-patched
export HERMES_BUILD=/tmp/hermes-typed HERMES_PATCHED_BUILD=/tmp/hermes-typed-patched
node bench.mjs --configs untyped,typed,typed+patched
```

On a connected Android device (arm64), pinned to the cores in `--cpus` (a `taskset` mask):

```sh
export ANDROID_NDK_HOME=~/Library/Android/sdk/ndk/29.0.14206865
./build-hermes.sh --android /tmp/hermes-typed-android
./build-hermes.sh --android --patched /tmp/hermes-typed-android-patched
export HERMES_ANDROID_BUILD=/tmp/hermes-typed-android HERMES_ANDROID_PATCHED_BUILD=/tmp/hermes-typed-android-patched
node bench.mjs --device android --cpus c0 --configs untyped,typed,typed+patched
```

## Configurations

A configuration is a base and any number of flags, joined by `+`.

- `untyped`: what ships today. `typed` adds `-typed -parse-flow`.
- `+patched`: link the VM with `hermes-patches/` applied and compile the unit against its headers.
- `+vm=NAME`: like `+patched` with another VM build, `HERMES_<NAME>_BUILD` (`HERMES_ANDROID_<NAME>_BUILD` on
  a device), to compare two states of the patches.
- `+--option=value`: pass an option to `host`, for example `+--gc-occupancy=0.25`. The collector options are
  `--gc-occupancy`, `--gc-init-heap-mb`, `--gc-alloc-in-young` and `--gc-revert-at-tti`.
- `+plain-exports`: export the reconciler's functions as plain properties instead of the getters Rolldown
  emits for a CommonJS chunk.
- `+native-app`: compile the app with `shermes` as well. This is an upper bound for the cost of running the
  app as bytecode, not something a release could ship.

Pass `--global=GC_STATS=1` to `host` to print allocation and collection counts per scenario.

## The Hermes patches

`0001-inline-typed-property-access.patch` changes `static_h.h` and the Hades collector, not the compiler.
A typed property store used to call into the VM for every pointer and for every slot past the sixth. With
the patch the store and the fast paths of its write barrier are inline: nothing to do for an object in the
young generation, and a card to dirty for an old object that receives a young pointer. The collector
publishes the young generation's address and whether an old generation collection needs the full barrier
on `SHRuntime`. Loads of numbers and untyped values from slots past the sixth are inline as well.

`0002-fill-literal-object-slots-once.patch` changes how a class instance or object literal of a native unit
gets its initial values. The object and its property storage have just been allocated in the young
generation, so the values are written straight to the slots instead of through a bounds decision and a
write barrier per slot.

## Notes

- The variants use `any` for elements, props, component functions and host instances, as React's Flow
  types do, and avoid syntax Hermes typed mode rejects. They do not follow the repository's TypeScript rules.
- Hermes stores six properties inline per object (`HERMESVM_DIRECT_PROPERTY_SLOTS`). A fiber has 22 fields,
  so field order matters: see `01-hot-fields-first`.
- Results are in `results/`.
