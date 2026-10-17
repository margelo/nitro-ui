## nitro-modules

An adapted version of react-native-nitro-modules including various improvements such as;

- SPM instead of CocoaPods
- ...

## HybridObject classes

`margelo::nitro::HybridClass` holds a HybridObject class's name, base class,
constructor, static methods, and instance members. Generated specs and Swift
bridges declare a nested `Class` with the JavaScript class name and its base
class's `Class`, and override `getHybridClass()` on instances:

```cpp
class HybridImageSpec : public virtual HybridObject {
public:
  struct Class {
    using Base = HybridObject::Class;
    static constexpr const char* name = "Image";
    static const std::shared_ptr<const HybridClass>& get();
  };
  // ...
};

const std::shared_ptr<const HybridClass>& HybridImageSpec::Class::get() {
  static const auto hybridClass = HybridClass::create<Class>([](HybridClass& clazz) {
    clazz.registerHybridGetter("width", &HybridImageSpec::getWidth);
  });
  return hybridClass;
}
```

`HybridClass::create<Class>()` reads `Class::name` and links the descriptor to
`Class::Base::get()`.

Register generated classes once with your module's `registerHybridClasses()`
function. Handwritten registration uses the same descriptor as the instances:

```cpp
#include <NitroModulesCxx/HybridClassRegistry.hpp>

HybridClassRegistry::registerHybridClass(HybridImageSpec::Class::get());
```

For a Swift implementation, use `HybridImageSpecSwift::Class::get()`.
`HybridClassRegistry::hasHybridClass(name)` and `getAllHybridClassNames()` query
registered classes. JavaScript exposes the same queries as
`NitroModules.hasHybridClass(name)` and `NitroModules.getAllHybridClassNames()`.

Each descriptor creates and caches a constructor and its JavaScript `prototype`
together per runtime. `getOrCreateJSClass(runtime)` returns both objects as a
`JSClass`. JavaScript `instanceof`, static inheritance, and instance prototype
chains use those objects.

## Nitro Modules proxy

`NitroModules` is the singleton installed by the native runtime. Use it to look up
HybridObject classes and call the instance methods. `NitroModulesProxy` exports
its native class with a private constructor, so JavaScript cannot create another
proxy.

```ts
import { NitroModules, NitroModulesProxy } from 'nitro-modules'

NitroModules instanceof NitroModulesProxy // true
NitroModules.constructor === NitroModulesProxy // true
NitroModules.getHybridClass('NitroModulesProxy') === NitroModulesProxy // true
NitroModules.getHybridClass('Performance')
```

Native installation must finish before importing `nitro-modules`.

## Errors (prototype)

C++ transports errors as `std::exception_ptr`, retaining their original type and
value. `margelo::nitro::Error` adds a message, name, native stack, and optional cause:

```cpp
#include <NitroModulesCxx/Error.hpp>

using margelo::nitro::Error;

// Returning an error captures a stack too. Copying or throwing it keeps that stack.
std::exception_ptr makeError() {
  return std::make_exception_ptr(Error("Could not open photo"));
}

void openPhoto() {
  try {
    readPhoto();
  } catch (...) {
    throw Error("Could not open photo", std::current_exception());
  }
}
```

Swift's existing `RuntimeError` captures a native stack at construction and accepts
an optional `cause`. Arbitrary Swift errors also work, including custom enums,
`LocalizedError`, and `NSError`:

```swift
do {
  try readPhoto()
} catch {
  throw RuntimeError("Could not open photo", cause: error)
}
```

The bridge retains arbitrary Swift errors and reads `localizedDescription` when
their message is first requested. `RuntimeError.from(cppError:)` now returns
`any Swift.Error`, restoring the original Swift value when available. C++
exceptions adapted to Swift keep their original `std::exception_ptr`, so passing
them back to C++ preserves typed catches. `RuntimeError` exposes `message`, `name`,
`stack`, `stackOrigin`, and `cause`.

JavaScript receives an ordinary `Error` with `message`, `name`, and optional
`cause`. An internal JSI `NativeState` retains the original native exception for
conversion back to native code. Errors do not inherit from `HybridObject`.
Synchronous methods, callbacks, and promise rejections use the same conversion.
The bridge no longer prepends method names to messages.

JavaScript's `stack` records the JS bridge location. `nativeStack` is a separate,
non-enumerable property, with `nativeStackOrigin` set to `"construction"` or
`"bridge"`. Keeping them separate avoids presenting two snapshots as one continuous
stack. JS-origin errors retain their original identity, stack, cause, and custom
properties when returned to the same live runtime. Primitive JS throws and promise
rejections also retain their values.

Native capture saves up to 64 return addresses using `execinfo` where available.
Symbolication happens once, when the native stack is read; copies share the
snapshot. Symbol names depend on the binary's available symbols, and this prototype
does not resolve source file/line information. Platforms without this backend
return an empty native stack. No C++23 requirement or runtime throw hook is added.

The prototype makes these tradeoffs:

- Constructing `Error` or `RuntimeError` captures the stack even if the value is
  returned without being thrown. A throw helper could capture later, but every
  throw would need to use it, and returned errors would need a separate policy.
- Ordinary C++ and Swift errors do not store a stack. Nitro can capture only the
  bridge location after their throwing frames have unwound. Restoring an arbitrary
  Swift error and bridging it again captures another bridge stack. Keeping that
  metadata would require a Swift wrapper, changing the value callers catch.
- `std::exception_ptr` preserves native types without changes to Nitrogen's type
  model. A universal error wrapper could make metadata uniform across native
  languages, but callers would need to unwrap it for typed catches.
- Native errors can acquire a new JS facade on each conversion. Their original
  native values and captured construction stacks remain intact; JS facade identity
  and its bridge stack are not stable across those conversions.

Cause chains support explicit Nitro causes, C++ `std::nested_exception`, and
`NSUnderlyingErrorKey` on native `NSError` instances. Conversion bounds cause
traversal at 64 entries (32 for `NSError` adaptation) and stops on cycles.
A future JNI adapter could retain
a global reference to the original `Throwable`, use its existing Java stack and
cause, and release the reference on an attached JVM thread.

JS-origin values cannot move between runtimes. A conversion to a different runtime
keeps their diagnostic name, message, and JS stack, but does not clone arbitrary
properties or causes. Mixed native/JS reference cycles still need care: a native
error retaining a JS cause can keep the graph alive if that cause references the
outer error. The runtime cache safely invalidates retained JS handles at teardown.

## C++ conversion concepts

Include `<NitroModulesCxx/JSIConverter.hpp>` to use the converters and their C++20
concepts. Extension headers include it before their declarations so their `requires`
clauses can use the concepts. Custom types can specialize `JSIConverter<T>` for either direction:

- `JSIDecodable<T>` requires `fromJSI(runtime, value)` to return `T`.
- `JSIEncodable<T>` requires `toJSI(runtime, value)` to return a type convertible
  to `jsi::Value`. `T` preserves the input's value category: use `T` for an rvalue,
  `T&` for a mutable lvalue, or `const T&` for a const lvalue.
- `JSIConvertible<T>` requires both `JSIDecodable<T>` and `JSIEncodable<T>`.

Unsupported types evaluate to `false`. Container operations check their elements
recursively and independently for each direction. A container can support decoding
without encoding, or encoding without decoding. Encoding containers reads their
elements through the existing const-reference or value accessors; it does not
consume move-only elements.

Hybrid method and property registration requires decodable arguments and encodable
return values. Arguments use their decayed C++ type, while return-value encoding
preserves references and value categories. `void` returns need no converter.

`JSITypeCheckable<T>` requires `canConvert(runtime, value)` to return `bool`.
`canConvert` remains a runtime shape check, separate from conversion support.
A custom decoder does not need it for direct conversion, but variant decoding
requires it to select an alternative. Concepts check declarations and constraints;
they do not validate custom converter implementations or individual JavaScript values.
