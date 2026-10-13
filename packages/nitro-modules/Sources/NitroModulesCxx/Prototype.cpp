//
//  Prototype.cpp
//  NitroModules
//
//  Created by Marc Rousavy on 07.08.24.
//

#include <NitroModulesCxx/Prototype.hpp>
#include <NitroModulesCxx/CommonGlobals.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <NitroModulesCxx/JSICache.hpp>
#include <NitroModulesCxx/NitroLogger.hpp>
#include <NitroModulesCxx/NitroTypeInfo.hpp>

namespace margelo::nitro {

jsi::Object Prototype::getObject(jsi::Runtime& runtime) const {
  // 1. Try looking for the given prototype in cache.
  //    If we find it in cache, we can create instances faster and skip creating the prototype from scratch!
  {
    JSICacheReference cache = JSICache::getOrCreateCache(runtime);
    auto cached = cache.getPrototype(getNativeInstanceId());
    if (cached != nullptr) {
      return jsi::Value(runtime, *cached).getObject(runtime);
    }
  }

  // 2. Get the base prototype of this prototype (recursively), then create the individual prototypes downwards
  //    until we reach our current prototype.
  std::string typeName = TypeInfo::getFriendlyTypename(getNativeInstanceId(), true);
  Logger::log(LogLevel::Info, "Prototype", "Creating new JS prototype for C++ instance type \"%s\"...", typeName.c_str());
  // The root is an ordinary object with the runtime's intrinsic Object.prototype.
  jsi::Object object = _base != nullptr ? jsi::Object::create(runtime, _base->getObject(runtime)) : jsi::Object(runtime);

  // 4. Add all Hybrid Methods to it
  for (const auto& method : getMethods()) {
    // method()
    const std::string& name = method.first;
    CommonGlobals::Object::defineProperty(runtime, object, name.c_str(),
                                          PlainPropertyDescriptor{
                                              .configurable = false,
                                              .enumerable = true,
                                              .value = method.second.toJSFunction(runtime),
                                              .writable = false,
                                          });
  }

  // 5. Add all properties (getter + setter) to it using defineProperty
  for (const auto& [name, getter] : getGetters()) {
    const auto& setterIterator = getSetters().find(name);
    if (setterIterator != getSetters().end()) {
      // get + set
      const HybridFunction& setter = setterIterator->second;
      CommonGlobals::Object::defineProperty(runtime, object, name.c_str(),
                                            ComputedPropertyDescriptor{// getter + setter
                                                                       .configurable = false,
                                                                       .enumerable = true,
                                                                       .get = getter.toJSFunction(runtime),
                                                                       .set = setter.toJSFunction(runtime)});
    } else {
      // get
      CommonGlobals::Object::defineProperty(runtime, object, name.c_str(),
                                            ComputedReadonlyPropertyDescriptor{// getter
                                                                               .configurable = false,
                                                                               .enumerable = true,
                                                                               .get = getter.toJSFunction(runtime)});
    }
  }

  // 6. In DEBUG, add a __type info to the prototype object.
#ifdef NITRO_DEBUG
  std::string prototypeName = "Prototype<" + typeName + ">";
  CommonGlobals::Object::defineProperty(runtime, object, "__type",
                                        PlainPropertyDescriptor{
                                            .configurable = false,
                                            .enumerable = true,
                                            .value = jsi::String::createFromAscii(runtime, prototypeName),
                                            .writable = false,
                                        });
#endif

  // Freeze the completed instance prototype in debug builds.
#ifdef NITRO_DEBUG
  CommonGlobals::Object::freeze(runtime, object);
#endif

  // 8. Throw it into our cache so the next lookup can be cached and therefore faster
  // Clone the JSI handle for the caller, then move the original into the cache.
  // Both handles refer to the same JavaScript object.
  jsi::Object result = jsi::Value(runtime, object).getObject(runtime);
  {
    JSICacheReference cache = JSICache::getOrCreateCache(runtime);
    cache.setPrototype(getNativeInstanceId(), std::move(object));
  }
  return result;
}

} // namespace margelo::nitro
