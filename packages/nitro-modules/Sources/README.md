# SwiftPM targets

The targets depend on each other in this direction:

```text
NitroModulesSwiftBridge (separate package)
  └─ NitroModulesAppleSwift
       ├─ NitroModulesAppleCxx
       │    └─ NitroModulesCxx
       └─ NitroModulesCxx
```

`NitroModulesCxx` contains the shared C++ types. `NitroModulesAppleCxx` adds
Apple-specific implementations and helpers for Swift. `NitroModulesAppleSwift`
imports those types and implements the Swift APIs.

C++ code that consumes Swift APIs lives in the separate
[`nitro-modules-swift-bridge`](../../nitro-modules-swift-bridge/README.md) package.
It includes `NitroModulesAppleSwift-Swift.h` after the C++ types referenced by that
generated header. The base targets must remain independent of the bridge.
