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
#include <NitroModulesAppleCxx/AnyMapUtils.hpp>
#include <NitroModulesAppleCxx/StringBufferConsumer.hpp>
#include "NitroModulesAppleSwift-Swift.h"
```

For Swift arrays, include the template converter:

```cpp
#include <NitroModulesSwiftBridge/JSIConverter+SwiftArray.hpp>
```

This header includes the generated Swift header and its C++ dependencies because
the template needs the full `swift::Array<T>` definition and its generic
constraints. It also includes the Swift string converter, so arrays of Swift
strings work directly. Element conversion uses `JSIConverter<T>`, including for
nested arrays. Like the vector converter, `canConvert` accepts empty arrays and
checks only the first element of nonempty arrays.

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
