## nitro-modules

An adapted version of react-native-nitro-modules including various improvements such as;

- SPM instead of CocoaPods
- ...

## HybridObject classes

`margelo::nitro::HybridClass` holds a HybridObject class's name, native type, base
class, constructor, static methods, and instance members. Generated specs and
Swift bridges expose this shared descriptor through their nested
`HybridClass::get()` provider and override `getHybridClass()` on instances.

Register generated classes once with your module's `registerHybridClasses()`
function. Handwritten registration uses the same descriptor as the instances:

```cpp
#include <NitroModulesCxx/HybridClassRegistry.hpp>

HybridClassRegistry::registerHybridClass(HybridImageSpec::HybridClass::get());
```

For a Swift implementation, the provider is `HybridImageSpecSwift::HybridClass`.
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
