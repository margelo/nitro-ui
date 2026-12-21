# Dev bundle reproductions for [#1555](https://github.com/margelo/nitro-ui/pull/1555)

Run from the root of this branch on macOS with Xcode, Bun, CMake, Ninja, and Python 3. The first run builds the pinned Hermes VM. The script reads the base revision from Git, so the checkout needs to include `5f7ab2b22`.

```sh
git submodule update --init --depth 1 packages/nitro-hermes/hermes
bun install --frozen-lockfile --ignore-scripts
bun scripts/hermesCompilers.ts
bash packages/bundler/repro-1555/run.sh
```

[The fixtures](reproduce.py) run against the base server and the checked-out server. Each row compares the base script, the PR's full script, and the PR's bytecode files. The [Swift probe](Probe.swift) downloads the modules with the iOS loader in a temporary cache. The [Hermes runner](evaluate.cpp) reproduces the native per-file result conversion and microtask checkpoint with minimal Rolldown hooks. No simulator is required.

The script exits with status 1 when it reproduces differences. I saw eight failures on `8ae62abf0`.

| Fixture | Base or expected result | Observed on the PR |
| --- | --- | --- |
| `wrapped-entry` | Entry sets the result to `["done"]` | Entry never runs |
| `cycle` | The imported function returns `"ok"` | Hermes throws when looking up `read` |
| `globals` | The installed fetch function survives | An app binding overwrites it, even in the full script |
| `microtasks` | The entry runs before the promise callback | Callback runs first |
| `completion` | The entry runs | Converting the dependency's result to a string throws |
| `footer` | The plugin footer runs | The footer is missing |
| `render` | The plugin changes the string to `"changed"` | The server exits in `moduleEnds` |
| `cache` | Every file in a ready bundle exists | After eviction the loader returns a missing file path |
