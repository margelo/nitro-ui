# React Nitro layout experiment

On this branch the example app runs on Lynx Starlight 4.1.0. React Nitro keeps
the same generated Static Hermes functions and C signatures as its Yoga build.
JavaScript, UIKit, and Android each pass the same opaque node pointer to an
adapter backed by a Starlight layout object. Native text measurement and frame
application use the example app's usual paths.

The pinned Yoga submodule supplies the public C headers. SwiftPM and CMake link
the Starlight implementation of the calls used by React Nitro. The Swift product
names, TypeScript declarations, and runtime global keep their existing names so
both engines can run an identical application bundle. The adapter implements
the API subset used by this experiment. [Upstream source and compatibility notes](Starlight/README.md)

From a fresh checkout, initialize the submodules and install the workspace:

```sh
git submodule update --init --recursive
bun install
```

The example's normal Release builds use the new engine on both platforms.
The standalone host build uses the same CMake target as Android:

```sh
bun run --cwd packages/react-nitro-yoga build
```

If switching a previously built checkout from Yoga, move the existing
`packages/react-nitro-yoga/.build/yoga` cache aside once before running the build.
CMake records the source directory in that cache. The build emits
`.build/yoga/libStarlight.a` and regenerates the checked-in bindings from
`ffi.config.ts` with the pinned Static Hermes compiler.
