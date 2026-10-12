---
name: react-nitro-swift-cxx
description: Apply react-nitro's review decisions when editing native Swift converters, generated bridges, or Swift import visibility.
---

- Generated calls always use `SwiftConverter<CppType, SwiftType>`. `SwiftType.requiresExplicitSwiftTarget` controls specialization declarations only; preserve default mappings for handwritten C++.
- For Array/Optional, implement the explicit specialization directly and delegate the default specialization to it. Use `CppElementType` / `SwiftElementType`; explain default-selection convenience consistently across equivalent specializations.
- Adapt callback signatures through the existing private native/JS alternatives and converter friendship. Do not add `AdaptedCallback` state just to record adaptation.
- Keep the native Promise adapter's `result.resolve(convertValue(value))` path direct. Unexpected conversion exceptions propagate; ordinary input rejections are forwarded separately. Do not add a broad recovery catch.
- Native enum diagnostics use `NITRO_DEBUG`; the generated enum's existing JS-input checks remain active in release.
- Preserve umbrella ordering: C++ prerequisites, dependency module umbrellas, local generated Swift definitions, then converters. Swift-facing public headers must not include their own `-Swift.h` or the private implementation umbrella.
- Foreign HybridObject converters come from their owning module. Shared runtime converters belong in `nitro-modules-swift-bridge`; generated module converters belong in that module's SwiftBridge target.
- Collect Swift imports from both API types and wrapped types. Use `getSwiftImports()` and `getImportsCode()` for access levels and promotion; avoid blanket `@usableFromInline` fixes.
- Optional dictionary cursor slots support types without default initializers. Do not lose that support for simpler iteration; Swift `.get()` can create owned values with allocation or retain/release costs.
