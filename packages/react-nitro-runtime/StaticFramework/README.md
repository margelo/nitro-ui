# Native framework experiment

This optional release mode compiles production React, react-reconciler, the
scheduler, and React Nitro's runtime/renderer JavaScript into a Static Hermes
unit. UIKit, Swift, and Yoga retain their existing implementations. Application
components remain bytecode and share React's module instance with the framework.

Generate the checked-in C unit and module manifest after dependency or framework
source changes:

```sh
bun packages/bundler/src/framework.ts
```

Build the example in Release with `REACT_NITRO_STATIC_FRAMEWORK=1` exported in the
process environment **and** supplied as an Xcode build setting. Use separate
DerivedData for native-framework and ordinary builds because the environment
changes the Swift package graph:

```sh
REACT_NITRO_STATIC_FRAMEWORK=1 DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer \
  xcodebuild -project 'apps/React Nitro Example/React Nitro Example.xcodeproj' \
  -scheme 'React Nitro Example' -configuration Release \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath .build/ios-static \
  REACT_NITRO_STATIC_FRAMEWORK=1 CODE_SIGNING_ALLOWED=NO build
```

The manifest controls which modules the app bundle obtains from the native unit.
The bundler checks the framework source fingerprint before building, and the app
checks the native unit's fingerprint before executing. Regenerate and rebuild
both artifacts when changing framework sources or dependencies. Normal release
bytecode and development source remain available with the option unset.

This is untyped native compilation. TypeScript annotations are erased by the
bundler; they do not automatically become Static Hermes type information.

For a renderer benchmark with real Yoga and JS substitutes for UIKit objects:

```sh
python3 benchmarks/hermes/framework.py --build-only
python3 benchmarks/hermes/framework.py --skip-build
```

Each sample mounts 50 labels, updates their text 500 times through React state,
and checks the resulting text and Yoga frames. Application components and the
mock host stay bytecode in both cases. Reported workload time excludes setup and
file reads. This does not measure UIKit text measurement or Swift/JSI calls.
