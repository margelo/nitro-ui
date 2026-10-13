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

jsi::Value Prototype::getObject(jsi::Runtime& runtime) const {
  return jsi::Value(runtime, getOrCreateObjects(runtime).prototype);
}

jsi::Function Prototype::getConstructor(jsi::Runtime& runtime) const {
  return getOrCreateObjects(runtime).constructor.getFunction(runtime);
}

const PrototypeObjects& Prototype::getOrCreateObjects(jsi::Runtime& runtime) const {
  // 1. Reuse both objects from this Runtime's cache.
  {
    auto cache = JSICache::getOrCreateCache(runtime);
    auto cached = cache.getPrototype(getNativeInstanceId());
    if (cached != nullptr) {
      return *cached;
    }
  }

  // 2. Materialize the base first, then create this type's instance prototype.
  Logger::log(LogLevel::Info, "Prototype", "Creating new JS prototype for \"%s\"...", _name.c_str());
  const PrototypeObjects* base = _base != nullptr ? &_base->getOrCreateObjects(runtime) : nullptr;
  jsi::Object object = base != nullptr ? jsi::Object::create(runtime, jsi::Value(runtime, base->prototype)) : jsi::Object(runtime);

  // 3. Add all Hybrid Methods to it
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

  // 4. Add all properties (getter + setter) to it using defineProperty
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

  // 5. In DEBUG, add a __type info to the prototype object.
#ifdef NITRO_DEBUG
  std::string prototypeName = "Prototype<" + TypeInfo::getFriendlyTypename(getNativeInstanceId(), true) + ">";
  CommonGlobals::Object::defineProperty(runtime, object, "__type",
                                        PlainPropertyDescriptor{
                                            .configurable = false,
                                            .enumerable = true,
                                            .value = jsi::String::createFromAscii(runtime, prototypeName),
                                            .writable = false,
                                        });
#endif

  // 6. Create the constructor, then attach both directions before publishing either object.
  jsi::HostFunctionType constructor;
  size_t argumentCount = 0;
  if (_constructor.has_value()) {
    constructor = _constructor->getHostFunction();
    argumentCount = _constructor->getParamCount();
  } else {
    constructor = [name = _name](jsi::Runtime& runtime, const jsi::Value&, const jsi::Value*, size_t) -> jsi::Value {
      throw jsi::JSError(runtime, "HybridClass \"" + name + "\" has no public constructor.");
    };
  }
  auto function = jsi::Function::createFromHostFunction(runtime, PropNameIDCache::get(runtime, _name),
                                                       static_cast<unsigned int>(argumentCount), std::move(constructor));
  CommonGlobals::Object::defineProperty(runtime, function, "prototype", PlainPropertyDescriptor{
    .configurable = false, .enumerable = false, .value = jsi::Value(runtime, object), .writable = false,
  });
  CommonGlobals::Object::defineProperty(runtime, object, "constructor", PlainPropertyDescriptor{
    .configurable = false, .enumerable = false, .value = jsi::Value(runtime, function), .writable = false,
  });

  // 7. Install static methods and inherit the base constructor through JSI.
  for (const auto& [name, method] : _staticMethods) {
    CommonGlobals::Object::defineProperty(runtime, function, name.c_str(), PlainPropertyDescriptor{
      .configurable = false, .enumerable = false, .value = method.toJSFunction(runtime), .writable = false,
    });
  }
  if (base != nullptr) {
    function.setPrototype(runtime, jsi::Value(runtime, base->constructor));
  }

  // 8. Freeze the completed instance prototype in debug builds.
#ifdef NITRO_DEBUG
  CommonGlobals::Object::freeze(runtime, object);
#endif

  // 9. Publish one complete cache entry. Its references stay valid until Runtime teardown.
  auto cache = JSICache::getOrCreateCache(runtime);
  return cache.setPrototype(getNativeInstanceId(), PrototypeObjects{std::move(object), std::move(function)});
}

} // namespace margelo::nitro
