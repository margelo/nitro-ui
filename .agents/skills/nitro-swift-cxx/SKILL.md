---
name: nitro-swift-cxx
description: Change Nitro's Swift/C++ bridge, native SwiftConverter specializations, generated Swift wrappers, or their ownership and include dependencies. Use for application-level interoperability in this repository, not Swift compiler contributions.
---

# Nitro Swift/C++ interoperability

Read the affected generator and runtime implementation together. Inspect the checked-out revision before assuming a converter, wrapper, or toolchain workaround exists. Keep native conversion and JSI conversion separate: `SwiftConverter` converts without a JavaScript runtime; `JSIConverter` validates and exchanges values with JavaScript.

## Choose converter types explicitly

- Nitrogen knows both representations. Generated calls use `SwiftConverter<CppType, SwiftType>` through `getSwiftConverter()` in `packages/nitrogen/src/syntax/swift/SwiftConverter.ts`. Do not restore recursive `needsSwiftTarget` branching in call generation.
- Preserve the separate choice of specialization declaration through `SwiftType.requiresExplicitSwiftTarget`. Named enums, structs, and HybridObjects provide default `SwiftConverter<CppType>` mappings. Records and variants use explicit pairs because the same structural C++ type can have different Swift wrappers in different modules.
- Default mappings are useful for handwritten C++. `SwiftConverter<std::vector<std::string>>::SwiftType` can resolve to `swift::Array<swift::String>` through the element converter. This is a declared mapping, not deduction from an expected return type.
- An ordinary `toSwift(cppValue)` call cannot deduce a destination solely from the caller's expected return type. A function template can deduce parameters from arguments when designed for that, but passing a Swift value does not choose an already specified enclosing class-template specialization.
- Recurse with both element representations in explicit container converters. Name them `CppElementType` and `SwiftElementType` so conversion direction stays clear.
- For Array and Optional, put conversion logic directly in the two-argument specialization and have the default specialization delegate to it. Do not add a separate helper class merely to share those two spellings. Other helpers can still be useful for signature matching or distinct specializations.
- Explain default convenience specializations consistently across Array, Optional, Promise, and Callback. Say that the element/result converter selects the default Swift representation; do not imply C++ and Swift types must be identical.

Relevant runtime code is under `packages/nitro-modules-swift-bridge/Sources/NitroModulesSwiftBridge/include/NitroModulesSwiftBridge/`: `SwiftConverter.hpp` and the `SwiftConverter+*.hpp` headers.

## Respect Swift header ordering

A forward declaration permits a type alias and function declarations involving that type. Bodies that construct or inspect the value need its complete definition. Verify the actual generated include path before saying a header compiles.

- `*-Swift-Cxx-Bridge.hpp` contains C++ helpers and forward declarations imported by Swift.
- `*-Swift-Cxx-Umbrella.hpp` is for C++ implementations. It includes the bridge, Swift support and module dependencies, the consuming module's generated `*-Swift.h`, and implementation dependencies in order.
- Do not import the implementation umbrella from Swift; that introduces a dependency cycle.
- `SwiftConverter.hpp` requires the consuming module's Swift definitions first. Avoid adding a second generated Swift header just to silence missing metadata errors.
- Generated native converter `.cpp` files include the umbrella before the converter header. A generated header can intentionally rely on that include context; distinguish this from being independently includable.
- For cross-module types, inspect `createSwiftUmbrellaHeader.ts`, module dependency collection, and both modules' generated headers. Compile the consuming module, not only the producer.

Source anchors: `packages/nitrogen/src/autolinking/ios/createSwiftUmbrellaHeader.ts`, `packages/nitrogen/src/syntax/swift/SwiftConverter.ts`, `packages/nitrogen/src/syntax/getModuleDependencies.ts`, and `SwiftHybridObjectBridge.ts`.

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

The generated native enum check is a `NITRO_DEBUG` diagnostic for invalid C++ values. Release callers still must provide a valid value because Swift's `fromRawValue` force unwraps it. Keep JSI validation active for JavaScript input in release builds. Do not move boundary validation behind a debug macro because a native invariant check uses one.

Source anchors: `SwiftConverter+Promise.hpp`, `packages/nitrogen/src/syntax/swift/SwiftEnum.ts`, and `packages/nitro-modules/Sources/NitroModulesCxx/include/NitroModulesCxx/NitroDefines.hpp`.

## Measure interop costs

Do not assume a cleaner wrapper or a `const&` at the receiving call makes conversion free. Inspect the generated Swift C++ header and ownership convention when changing values, optionals, cursors, or callback captures.

The dictionary cursor uses optional output slots so values need not have a default initializer. Check whether the toolchain allocates opaque storage for `swift::Optional<T>::none()` and whether `.get()` returns an owned value. Separate slot setup from per-element unwrapping; heap-backed string copies can add retain/release traffic without copying the whole buffer.

Review `JSIConverter+SwiftDictionary.hpp`, `SwiftConverter+Dictionary.hpp`, and `packages/nitrogen/src/syntax/swift/SwiftRecord.ts` together. Use the [performance verification guidance](../react-nitro-contributor/references/verification.md#performance-questions) to measure both traversal and real JSI conversion. Do not replace optional slots with a default-construction requirement merely to reduce overhead.

## Verify the generated boundary

TypeScript typechecking does not establish that Swift-exported C++ compiles. For substantive interop changes, regenerate affected production outputs and compile the relevant Swift and C++ module path. Cover debug and release when a debug macro changes behavior. Use two modules wrapping the same structural C++ type when changing wrapper selection; for dependency ordering, compile the affected producer-consumer path. See the [native verification commands](../react-nitro-contributor/references/verification.md#native-changes). Report what actually ran; a simulator build does not establish device behavior.
