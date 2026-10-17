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

## Errors (combined-stack prototype)

This is an alternative to the [separate-stack prototype](https://github.com/margelo/react-nitro/pull/419).
Both preserve native error values. This version captures language boundaries and
async origins so native errors can expose one `stack` containing native and JS
frames, with labels where execution crosses a boundary.

C++ transports errors as `std::exception_ptr`, retaining their original type and
value. `margelo::nitro::Error` adds a message, name, construction stack, and optional
cause:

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

Swift's `RuntimeError` captures a construction stack and accepts an optional
`cause`. Arbitrary Swift errors also work, including custom enums, `LocalizedError`,
and `NSError`:

```swift
do {
  try readPhoto()
} catch {
  throw RuntimeError("Could not open photo", cause: error)
}
```

The bridge retains arbitrary Swift errors and reads `localizedDescription` when
their message is first requested. `RuntimeError.from(cppError:)` returns
`any Swift.Error`, restoring the original Swift value when available. C++ errors
adapted to Swift keep their original `std::exception_ptr`, so passing them back
preserves typed catches. `RuntimeError` exposes `message`, `name`, `stack`,
`stackOrigin`, and `cause`.

JavaScript receives an ordinary `Error` with `message`, `name`, optional `cause`,
and these non-enumerable properties:

- `stack`: a lazily formatted, writable string containing native and JS segments.
- `stackFrames`: structured native frames, original JS frame text, and boundary
  labels. Each read returns a fresh array.
- `stackOrigin`: `"construction"` for Nitro errors, or `"bridge"` when the original
  error did not carry a native stack.

An internal JSI `NativeState` keeps the original exception. Errors do not inherit
from `HybridObject`. Typed methods, callbacks, and promise rejections use the same
conversion, without prepending method names to messages. JS-origin errors keep
their original identity, stack, causes, and custom properties in the same live
runtime, including frozen errors. Their existing stacks are not rewritten.
Primitive JS throws and promise rejections keep their values too.

### Stack capture and ordering

Each typed JS-to-native call captures the JS caller stack and a native boundary.
Native-to-JS callbacks record the intervening native segment. A nested native call
removes matching caller suffixes before appending the older segments. Native
frames use `at symbol (image+offset)` formatting; JS frames retain their engine
format. Explicit boundary labels distinguish language transitions, async scheduling,
and observation of an error constructed outside the current context.

`Error` and `RuntimeError` keep the context from construction, even when returned,
copied, or thrown later. `Promise::async`, `Dispatcher::runAsyncAwaitable`, queued
callbacks, and JS Promise delivery retain the initiating context across threads. A Promise
created without context labels its JS export as an observation, rather than
claiming it started there. Async segments describe a causal chain across tasks,
not a single live thread stack.

Contexts contain native addresses and JS text, with no JSI handles. They can
outlive their originating runtime. Custom native work can propagate a context
with `ErrorContext::captureAsync()` and `ErrorContextScope(context, true)`.
Custom JSI calls can use `NativeCallScope` and `JavaScriptCallScope` to record
language boundaries. Raw HybridFunctions still manage their own exception
conversion and scopes.

### Symbols and source locations

Capture saves up to 64 native return addresses using `execinfo` where available.
Symbol lookup runs once per shared snapshot, on first read. Throwing synchronously
constructs a `jsi::JSError`, which reads the stack at the bridge; returned errors
can defer that work. Lazy lookup assumes native images stay loaded until their
metadata is read. Native `stackFrames`
include the captured PC, adjusted symbolication address, image load address,
image-relative offset, symbol, and Apple Mach-O UUID. Addresses are hex strings
to avoid JavaScript number precision loss. Platforms without this capture backend
produce empty native segments.

Native source lines are not generally available inside an installed app. Apple
builds can keep them in an external dSYM, which must match the binary's UUID.
These frames retain enough information for later symbolication against that
matching file. Without it, the stack still shows available symbols and addresses.
Swift symbols may remain mangled until symbolicated. Optimized or inlined calls
may not exist as physical frames. JS source mapping remains the debugger's job;
this prototype preserves Hermes bytecode locations and truncation notices.

See Apple's guides to [building with debugging information](https://developer.apple.com/documentation/xcode/building-your-app-to-include-debugging-information)
and [locating matching symbol files](https://developer.apple.com/documentation/xcode/locating-a-missing-debug-symbol-file).

### Trade-offs and alternatives

- Capturing JS and native boundaries costs time on successful calls. A local
  arm64 Hermes microbenchmark (`-O1`, three samples) measured a median of 672 ns
  per trivial call, compared with 14.5 ns for the separate-stack prototype.
  Throwing and formatting an error measured 41.5 us versus 124 us, because the
  combined path trims interpreter frames. These numbers are not app benchmarks.
  An opt-in capture mode could avoid the successful-call cost, at the expense of
  missing earlier callers when capture was disabled.
- Reading the engine's `stack` can invoke a custom getter or formatter during
  successful calls. Throwing getters are ignored and recursive capture is guarded,
  but their side effects cannot be undone. An engine API for raw frames could
  avoid this and reduce formatting overhead.
- Ordinary C++ and Swift errors have no construction stack. Their throwing frames
  have already unwound when Nitro sees them. The bridge labels that fallback;
  it cannot recover a throw site. Restoring an arbitrary native error and bridging
  it again captures another bridge snapshot. A universal error handle could keep
  that metadata, but would change the value callers catch and need to unwrap.
- Original native values survive conversion, but each conversion can create a new
  JS facade. JS facade identity is not stable. Nitro construction stacks survive.
- Arbitrary getter/Proxy reentry outside instrumented scopes can omit intermediate
  native segments. Custom native Promise listeners run in their settling thread's
  context. Some converter/helper symbols remain visible. Capture is bounded to
  64 segments and labels omitted or unavailable context.
- Boundary labels and native locations are additions to engine stack syntax.
  Debuggers and crash reporters may need an adapter for `stackFrames`; this
  prototype does not verify their parsers. Keeping `stack` entirely JS and exposing
  `nativeStack` separately avoids that compatibility risk and the boundary cost.

Cause chains support explicit Nitro causes, C++ `std::nested_exception`, and
`NSUnderlyingErrorKey` on native `NSError` instances. Conversion bounds cause
traversal at 64 entries (32 for `NSError` adaptation) and stops on cycles.
A future JNI adapter could retain the original `Throwable` with a global
reference, add its Java frames as another segment, preserve its cause, and release
the reference on an attached JVM thread.

JS-origin values cannot move between runtimes. Conversion to a different runtime
keeps their diagnostic name, message, and JS stack, but does not clone arbitrary
properties or causes. Mixed native/JS reference cycles still need care: a native
error retaining a JS cause can keep the graph alive if that cause references the
outer error. The runtime cache invalidates retained JS handles at teardown.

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
