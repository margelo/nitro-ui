# SwiftPM targets

The targets depend on each other in this direction:

```text
NitroModulesAppleSwift
  ├─ NitroModulesAppleCxx
  │    └─ NitroModulesCxx
  └─ NitroModulesCxx
```

`NitroModulesCxx` contains the shared C++ types. `NitroModulesAppleCxx` adds
Apple-specific implementations and helpers for Swift. `NitroModulesAppleSwift`
imports those types and implements the Swift APIs.
