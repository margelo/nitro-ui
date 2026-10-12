---
name: react-nitro-core
description: Change Nitro Modules native runtime code in react-nitro, including HybridObjects, callbacks, promises, JSI conversion, dispatch, and ownership. Use for packages/nitro-modules and runtime-facing bridge changes; react-nitro-core contains application services rather than the generic Nitro runtime.
---

# Nitro Modules core

Use this skill for native runtime behavior and ownership. Read the relevant implementation before changing it: the contracts below guide review but do not replace the current source.

## Choose the owning package

Generic runtime behavior belongs in `packages/nitro-modules`. `packages/react-nitro-core` supplies app services such as timers and logging. Shared runtime C++ consuming emitted Swift declarations belongs in `packages/nitro-modules-swift-bridge`; preserve the base targets' independence from it. Module-specific generated converters belong in their owning module's SwiftBridge target. See [package structure](../react-nitro-contributor/references/package-map.md) when changing dependencies.

## Keep representation details private

- Add a public constructor, adapter type, or state alternative only when it represents a real supported use case.
- Prefer narrowly scoped converter friendship when a converter needs to inspect existing private state.
- For callback signature conversion, reuse the existing native or JS representation. An extra variant alternative solely to remember that conversion happened usually adds unnecessary state and dispatch paths.
- Preserve reference identity and ownership when rewrapping an object. Check whether the existing factory or converter already handles this.
- Treat a cleaner abstraction as a design proposal, not evidence that allocation, copying, or dispatch costs are unchanged.

## Callback lifetime and dispatch

Read `Callback.hpp`, `InlineCallback.hpp`, `JSIConverter+Callback.hpp`, and `Dispatcher.hpp` under `NitroModulesCxx/include/NitroModulesCxx` for callback changes.

- `Callback` is escapable; `InlineCallback` is borrowed and must remain inside its calling scope. Use the explicit `escape()` operation when storage or later invocation is needed.
- Preserve the distinction between copying with `escape() const&` and transferring with `escape() &&`. Do not invoke an inline callback after its implementation has been transferred.
- JS callbacks carry a runtime reference, a `BorrowingReference<jsi::Function>`, and a weak dispatcher. Keep those lifetime relationships when adapting a signature.
- `callSync()` on a JS callback requires the runtime's dispatcher context. `callAsync()` and `callAndForget()` dispatch JS work there.
- A native callback currently runs immediately even through `callAsync()`; a returned promise does not imply a thread hop. Preserve this behavior unless the task changes that contract.
- Preserve the difference between a return value, an async result, and `callAndForget`. A native conversion wrapper can still convert a discarded result and throw.
- Preserve microtask draining in the JS callback paths. Moving an invocation into a new wrapper must not silently change when pending JS work runs.
- Keep the existing checks for a destroyed dispatcher or invalidated function. A strong callback handle does not keep its JS runtime alive.

## Promise settlement and listeners

Read `Promise.hpp`, `Promise.cpp`, and the relevant dispatcher or Swift adapter before changing promise behavior.

- Settle each promise exactly once. Forward an input rejection separately from transforming its resolved value.
- Listeners run synchronously on the settling thread, or immediately when registered on an already settled promise. They do not inherently run on the JS thread.
- Capture the shared state before invoking user code, and invoke listeners after unlocking. A listener can reenter the promise or destroy the last visible promise handle.
- Preserve the release of the opposite listener list after settlement so captured values do not remain retained unnecessarily.
- For the native Swift Promise adapter, follow the [interop error policy](../react-nitro-swift-cxx/SKILL.md#keep-adapter-error-behavior-deliberate). Ordinary work failure handled by `Promise::async` or a dispatcher is a separate contract.
- A listener exception can escape after the source is settled. Catching around `resolve()` and rejecting the same promise can attempt a second settlement. Explain this consequence if modifying exception behavior.
- Preserve the deliberate out-of-line template definitions and deferred payload use that allow Swift to import promises with incomplete payload types.

## Ownership and JSI values

- Use `JSICache` and `BorrowingReference` for JSI values that escape their immediate call. Read their implementations before substituting ordinary shared ownership.
- A `BorrowingReference` can be invalidated while references still exist. Its reference count is not a guarantee that a JS value remains usable.
- Preserve runtime identity checks when converting or reusing JS-backed values. Access runtime-backed values on the owning runtime thread. A null check does not make concurrent runtime destruction safe.
- Keep `JSICacheReference` scoped to the current operation; it holds the cache lock. Do not store it as a long-lived object field.
- `HybridObject` identity is backed by shared ownership and runtime-specific JS wrappers. Preserve `shared()`, object caching, disposal, and external-memory accounting when changing boxing.
- For `ArrayBuffer`, distinguish storage ownership from thread safety. Native copies share ownership; JS-backed storage remains runtime-dependent.
- Acquire an owning buffer on the JS thread or copy before using borrowed bytes elsewhere. A view can own its lifetime by retaining its backing owner without owning the raw allocation itself.

## Converters and validation

Retain existing converter contracts for empty containers, nested optionals,
numeric validity, string lengths/encoding, and runtime ownership when touching
those paths. Inspect a specialization's implementation before assuming
`canConvert()` deeply validates every element.

`JSIDecodable`, `JSIEncodable`, and `JSITypeCheckable` are separate capabilities.
Preserve value categories when encoding; a container conversion must not consume
its elements accidentally. HybridObject-to-JS conversion goes through `toObject`
and its runtime-specific caching and memory-pressure handling.

String conversion has counted-length paths for embedded nulls and encoding
handling. The fast UTF-16 path is selected by the package's build configuration;
do not assume every JSI runtime has the same constructor implementation.

## Check costs at language boundaries

- Inspect whether accessors return a reference or an owned value. A C++ call spelled `.get()` can copy a Swift value and add retain/release traffic.
- Count storage setup per conversion and copying per element separately. Empty containers expose fixed overhead that large inputs can hide.
- Do not assume `swift::Optional<T>` is free storage or that `std::move` removes Swift reference counting. Inspect emitted bindings and measure when changing these paths.
- Avoid claiming that String copies copy their whole buffer; shared storage and small-string behavior depend on the value and implementation.
- For performance-sensitive adapters, compare equivalent old and new conversions in optimized builds with representative scalar and reference-backed values. Include the actual JSI consumer when it affects the result.
- Explain a tradeoff if extra storage is required for types without a default initializer. Do not silently require default construction merely to obtain an iteration slot.

## Source and validation entry points

The runtime headers named above live in `packages/nitro-modules/Sources/NitroModulesCxx/include/NitroModulesCxx`. Swift wrappers live in `packages/nitro-modules/Sources/NitroModulesAppleSwift`. C++/Swift adapters live in `packages/nitro-modules-swift-bridge/Sources/NitroModulesSwiftBridge`.

Use the current package manifests to select the smallest affected native build. Compile a real consumer when changing templates or cross-language declarations; a library build can leave templates uninstantiated. For callback and promise changes, exercise the affected native or JS paths, existing and future settlement, and lifetime teardown relevant to the change. Cover both native and JS paths when changing their shared behavior. Report which paths actually ran.

Use the [shared verification guide](../react-nitro-contributor/references/validation.md) for build commands and performance measurement.
