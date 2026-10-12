---
name: react-nitro-swift-cxx
description: Change Nitro's Swift/C++ bridge, native SwiftConverter specializations, generated Swift wrappers, or their ownership and include dependencies. Use for application-level interoperability in this repository, not Swift compiler contributions.
---

# Nitro Swift/C++ interoperability

Read the affected generator and runtime implementation together. Inspect the checked-out revision before assuming a converter, wrapper, or toolchain workaround exists. Keep native conversion and JSI conversion separate: `SwiftConverter` converts without a JavaScript runtime; `JSIConverter` converts across the JavaScript/native boundary.

## Preserve target layering

Shared runtime C++ consuming Swift lives in `packages/nitro-modules-swift-bridge`, above
`NitroModulesAppleSwift`, `NitroModulesAppleCxx`, and `NitroModulesCxx`. Keep the
base targets independent of the Swift-consuming bridge. Module-specific generated
converters belong in their module's SwiftBridge target. Use the
[package map](../react-nitro-contributor/references/package-map.md) and manifests
when deciding which target owns a dependency.

## Choose converter types explicitly

- Nitrogen knows both representations. Generated calls use `SwiftConverter<CppType, SwiftType>` through `getSwiftConverter()` in `packages/nitrogen/src/syntax/swift/SwiftConverter.ts`. Do not restore recursive `needsSwiftTarget` branching in call generation.
- Preserve the separate choice of specialization declaration through `SwiftType.requiresExplicitSwiftTarget`. Named enums, structs, and HybridObjects provide default `SwiftConverter<CppType>` mappings. Records and variants use explicit pairs because the same structural C++ type can have different Swift wrappers in different modules.
- Default mappings are useful for handwritten C++. `SwiftConverter<std::vector<std::string>>::SwiftType` can resolve to `swift::Array<swift::String>` through the element converter. This is a declared mapping, not deduction from an expected return type.
- An ordinary `toSwift(cppValue)` call cannot deduce a destination solely from the caller's expected return type. A function template can deduce parameters from arguments when designed for that, but passing a Swift value does not choose an already specified enclosing class-template specialization.
- Recurse with both element representations in explicit container converters. Name them `CppElementType` and `SwiftElementType` so conversion direction stays clear.
- For Array and Optional, put conversion logic directly in the two-argument specialization and have the default specialization delegate to it. Do not add a separate helper class merely to share those two spellings. Other helpers can still be useful for signature matching or distinct specializations.
- Explain default convenience specializations consistently across Array, Optional, Promise, and Callback. Say that the element/result converter selects the default Swift representation; do not imply C++ and Swift types must be identical.

Do not conflate `canImportFromCpp`, `canExportToCpp`, `isReferenceType`, `needsSwiftConversion`, and `requiresExplicitSwiftTarget`. They describe different representation or boundary requirements. Named wrappers delegate explicit-target policy; lowered `SwiftResultType` already includes the resolved payload in its C++ identity.

Relevant runtime code is under `packages/nitro-modules-swift-bridge/Sources/NitroModulesSwiftBridge/include/NitroModulesSwiftBridge/`: `SwiftConverter.hpp` and the `SwiftConverter+*.hpp` headers.

## Respect Swift header ordering

A forward declaration permits a type alias and function declarations involving that type. Bodies that construct or inspect the value need its complete definition. Verify the actual generated include path before saying a header compiles.

- `*-Swift-Cxx-Bridge.hpp` contains C++ helpers and forward declarations imported by Swift.
- `*-Swift-Cxx-Umbrella.hpp` is for C++ implementations. It includes the bridge, Swift support and module dependencies, the consuming module's generated `*-Swift.h`, and implementation dependencies in order.
- Public C++ headers imported by Swift must not include their own generated `Module-Swift.h`. Do not import the implementation umbrella from Swift; both introduce dependency cycles. A private implementation umbrella deliberately requests complete definitions despite its `.hpp` suffix.
- `SwiftConverter.hpp` requires the consuming module's Swift definitions first. Avoid adding a second generated Swift header just to silence missing metadata errors.
- Generated native converter `.cpp` files include the umbrella before the converter header. Native converter headers requiring Swift metadata intentionally rely on that context. Ordinary declaration headers must declare their own dependencies.
- Let `createSwiftUmbrellaHeader.ts` own local generated headers and dependency module umbrellas. Foreign HybridObject native and JSI converters come from their owning module; do not generate competing copies in consumers.
- The runtime umbrella currently supplies prerequisites and `NitroModulesAppleSwift-Swift.h`. Runtime String and AnyJSON type providers request their JSI converters separately; preserve both dependencies unless changing that contract.
- Verify header search paths: SwiftPM can expose a flat generated header while a framework uses `Module/Header.h`. `space: 'system'` selects angle brackets, not an existing module-qualified path. Prefer target exposure and colocated bridge/umbrella headers over emitted `../` workarounds.
- For cross-module types, inspect `createSwiftUmbrellaHeader.ts`, module dependency collection, and both modules' generated headers. Compile the consuming module, not only the producer.

Put out-of-line implementation bodies and their dependencies in `.cpp` files; retain definitions in headers when templates, inline bodies, or layout require them. `canImportFromCpp` is not equivalent to `swift::isUsableInGenericContext<T>`. Generate and compile before claiming an include can be removed.

Source anchors: `packages/nitrogen/src/autolinking/ios/createSwiftUmbrellaHeader.ts`, `packages/nitrogen/src/syntax/swift/SwiftConverter.ts`, `packages/nitrogen/src/syntax/getModuleDependencies.ts`, and `SwiftHybridObjectBridge.ts`.

## Swift visibility

Collect imports according to their actual use with `getSwiftImports()` and render
them with `getImportsCode()`. A dependency exposed in a public signature needs
public access; implementation-only usage should have the narrower suitable
access. The renderer promotes duplicate module imports to the widest needed level.

Inspect both original API types and wrapped bridge types. A generated accessor
can expose a wrapper that requires an import absent from the original type.
Preserve the manifest's import-visibility features when verifying this.

Do not add `@usableFromInline` as a blanket visibility or performance fix. Consider
it when an actual `@inlinable` implementation needs an internal declaration, and
check the resulting ABI/API exposure with the compiler.

## Preserve ownership and callback identity

`Callback.hpp` stores native and JS callbacks in a private variant. Signature adaptation alone does not justify a new public callback category such as `AdaptedCallback` or another variant alternative.

Use the existing converter friendship to inspect the representation. Native callbacks can wrap an argument/result conversion lambda. JS callbacks can reuse the runtime, borrowed JS function, and weak dispatcher with the new signature's converters. Preserve those lifetime and dispatch semantics; converting a signature must not accidentally retain a runtime or dispatcher.

Keep argument value/reference conventions and `void` returns correct. Check identity conversions as well as changed signatures. Review `SwiftConverter+Callback.hpp` together with `packages/nitro-modules/Sources/NitroModulesCxx/include/NitroModulesCxx/Callback.hpp`.

For HybridObjects, inspect the paired retain/consume operations and weak C++ wrapper cache in `SwiftHybridObjectBridge.ts`. A helper returning an object or calling a Swift method may introduce a copy or retain. Do not replace a borrowing adapter without verifying what the current Swift-generated C++ API supports.

## Keep adapter error behavior deliberate

The native Promise converter deliberately resolves through a direct conversion:

```cpp
input.addOnResolvedListener([result, convertValue](const auto& value) {
  result.resolve(convertValue(value));
});
```

Ordinary input rejection is forwarded separately. Do not add an optional temporary and broad catch merely to translate unexpected conversion failures into a rejection. A conversion exception now escapes the listener; if caught upstream, the destination may remain pending, and a surrounding async path can encounter a second-settlement assertion. Preserve this chosen behavior unless the task explicitly revisits it. This is a policy for this adapter, not a rule to remove error handling elsewhere.

The generated native enum check is a `NITRO_DEBUG` diagnostic for invalid C++ values. Release callers still must provide a valid value because Swift's `fromRawValue` force unwraps it. Keep the generated enum's existing JavaScript-input checks active in release builds. Do not move those checks behind a debug macro because the native invariant check uses one.

Source anchors: `SwiftConverter+Promise.hpp`, `packages/nitrogen/src/syntax/swift/SwiftEnum.ts`, and `packages/nitro-modules/Sources/NitroModulesCxx/include/NitroModulesCxx/NitroDefines.hpp`.

## Measure interop costs

Do not assume a cleaner wrapper or a `const&` at the receiving call makes conversion free. Inspect the generated Swift C++ header and ownership convention when changing values, optionals, cursors, or callback captures.

The dictionary cursor uses optional output slots so values need not have a default initializer. Check whether the toolchain allocates opaque storage for `swift::Optional<T>::none()` and whether `.get()` returns an owned value. Separate slot setup from per-element unwrapping; heap-backed string copies can add retain/release traffic without copying the whole buffer.

Review `JSIConverter+SwiftDictionary.hpp`, `SwiftConverter+Dictionary.hpp`, and `packages/nitrogen/src/syntax/swift/SwiftRecord.ts` together. Use the [performance verification guidance](../react-nitro-contributor/references/validation.md#performance-questions) to measure both traversal and real JSI conversion. Do not replace optional slots with a default-construction requirement merely to reduce overhead.

## Verify the generated boundary

TypeScript typechecking does not establish that Swift-exported C++ compiles. For substantive interop changes, regenerate affected production outputs and compile the relevant Swift and C++ module path. Cover debug and release when a debug macro changes behavior. Use two modules wrapping the same structural C++ type when changing wrapper selection; for dependency ordering, compile the affected producer-consumer path. See the [native verification commands](../react-nitro-contributor/references/validation.md#native-changes). Report what actually ran; a simulator build does not establish device behavior.
