# NitroModules Swift bridge

C++ converters that use Swift types live in this package. It depends on
`NitroModules`, whose Swift target already depends on the base C++ targets.
Keeping the bridge here avoids a dependency cycle.

Add `../nitro-modules-swift-bridge` as a local package dependency and use its
`NitroModulesSwiftBridge` product in C++ targets that need these converters:

```cpp
#include <NitroModulesSwiftBridge/JSIConverter+SwiftString.hpp>
```

The public header forward-declares `swift::String`. Callers that construct or
inspect Swift strings also need the generated Swift header, after its C++ types:

```cpp
#include <NitroModulesAppleCxx/StringBufferConsumer.hpp>
#include <NitroModulesAppleCxx/SwiftValueCallbacks.hpp>
#include "NitroModulesAppleSwift-Swift.h"
```

For Swift arrays, include the template converter:

```cpp
#include <NitroModulesSwiftBridge/JSIConverter+SwiftArray.hpp>
```

Include your module's generated Swift header and its C++ dependencies first;
the template needs the full `swift::Array<T>` definition and its generic
constraints. The array converter includes the Swift string converter, so arrays of Swift
strings work directly. Element conversion uses `JSIConverter<T>`, including for
nested arrays. Like the vector converter, `canConvert` accepts empty arrays and
checks only the first element of nonempty arrays.

To convert between C++ and Swift values without a JavaScript runtime, use
`SwiftConverter<T>`, where `T` is the C++ type. Include your module's generated
Swift header first, then the converter:

```cpp
#include <NitroModulesAppleCxx/StringBufferConsumer.hpp>
#include <NitroModulesAppleCxx/SwiftValueCallbacks.hpp>
#include "NitroModulesAppleSwift-Swift.h"
#include <NitroModulesSwiftBridge/SwiftConverter.hpp>

using namespace margelo::nitro;
using Values = std::vector<std::optional<std::string>>;

Values values = {"hello", std::nullopt};
SwiftConverter<Values>::SwiftType swiftValues = SwiftConverter<Values>::toSwift(values);
Values roundTrip = SwiftConverter<Values>::fromSwift(swiftValues);
```

| C++ type `T` | `SwiftConverter<T>::SwiftType` |
| --- | --- |
| `double`, `bool`, and other types with Swift interop metadata | `T` (unchanged) |
| `std::string` | `swift::String` |
| `margelo::nitro::AnyJSON` | `NitroModulesAppleSwift::AnyJSON` |
| `std::optional<T>` | `swift::Optional<SwiftConverter<T>::SwiftType>` |
| `Promise<T>` | `Promise<SwiftConverter<T>::SwiftType>` |
| `Callback<R(Args...)>` | `Callback` with converted arguments and return type |
| `std::vector<T>` | `swift::Array<SwiftConverter<T>::SwiftType>` |

Arrays and optionals convert their elements recursively, preserving empty
containers and nested optional states such as `.some(.none)`. Strings use Swift's
built-in C++ interop conversions, with a counted UTF-8 fallback for embedded nulls
that Swift's C-string-based constructor would truncate. Invalid UTF-8 is repaired
to U+FFFD when converting to Swift. The automatic pass-through converter requires
`swift::isUsableInGenericContext<T>`, which Swift's generated header enables for
supported primitives, exported Swift types, and imported C++ types with emitted
metadata. This check is stricter than whether Swift can import a C++ declaration;
for example, typed pointers do not automatically qualify. Types without this
metadata need a custom `SwiftConverter<T>` specialization with a `SwiftType` alias
and `fromSwift`/`toSwift` methods.

The C++20 concept `SwiftConvertible<T>` checks both conversion methods and the
Swift interop metadata of the resulting `SwiftType`. Use it to constrain generic
C++ APIs that consume Swift converters:

```cpp
template <SwiftConvertible T>
void useConverter(const T& value);
```

Arrays and optionals require `SwiftConvertible` elements recursively. Unsupported
types evaluate to `false` when checking the concept, including unsupported elements
inside nested containers; directly calling an unsupported converter fails at
compile time.

Generated C++ HybridObject methods convert arguments before calling their `_Swift`
method and convert the result back to C++. JS calls the Swift signatures directly.
Methods whose types do not yet have native converters keep their throwing stub.

Generated calls always specify both types with `SwiftConverter<CppType, SwiftType>`.
The one-argument form remains available when the C++ type has a default Swift
representation.

Promises convert resolved values and forward rejections to the destination promise.
Conversion errors propagate as C++ exceptions.

Callback converters wrap native functions and reuse JS functions with their runtime
and weak dispatcher. Each resulting callback keeps the usual sync, async, and
fire-and-forget behavior.

Nitrogen emits `SwiftConverter+Type.hpp` and `.cpp` beside generated Swift types.
Structural types use `SwiftConverter<T, SwiftType>` because different modules can
wrap the same C++ type in different Swift types. The explicit target also works
recursively in arrays, optionals, promises, and callbacks.

Build from this directory with Xcode's Swift 6.4 toolchain:

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcrun swift build
```

The manifest uses `GENERATED_MODULEMAP_DIR`, supplied by Swift Build and Xcode,
to find the generated header. C++ consumers of that header need the same search
path and `-fno-modules` settings.

String conversion assumes that the runtime creates UTF-16 strings directly,
without JSI's default fallback. `hasFastJsiUtf16Constructor` is a C++ `constexpr bool`,
initialized from the `NITRO_JSI_HAS_FAST_UTF16` define in `Package.swift`.
It defaults to `true`; Nitro's Hermes runtime and decorators that forward UTF-16
creation support this path.
There is no per-conversion runtime probe or dependency on the Hermes interface.

When building the bridge for a runtime without fast UTF-16 creation, set the
manifest's define to `"false"`, or override it for a command-line build:

```sh
xcrun swift build -c release \
  -Xcxx -UNITRO_JSI_HAS_FAST_UTF16 \
  -Xcxx -DNITRO_JSI_HAS_FAST_UTF16=false
```

Swift then supplies ASCII or UTF-8 to JSI. Native UTF-8 strings are borrowed;
Foundation-backed UTF-16 strings are repaired and transcoded to UTF-8 first.
The runtime creates its final string using its ASCII or UTF-8 constructor.

The flag selects a conversion path; it does not detect JSI API or ABI support.
In the pinned JSI version, the default UTF-16 implementation builds an escaped
JavaScript literal and calls the global `eval` function for non-ASCII text.
An enabled build must use a direct implementation or a forwarding wrapper.
