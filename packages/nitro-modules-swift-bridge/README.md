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
#include "NitroModulesAppleSwift-Swift.h"
```

Build from this directory with Xcode's Swift 6.4 toolchain:

```sh
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer xcrun swift build
```

The manifest uses `GENERATED_MODULEMAP_DIR`, supplied by Swift Build and Xcode,
to find the generated header. C++ consumers of that header need the same search
path and `-fno-modules` settings.
