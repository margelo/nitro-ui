//
//  HybridObjectRegistry.cpp
//  react-native-nitro
//
//  Created by Marc Rousavy on 22.07.24.
//

#include <NitroModulesCxx/HybridObjectRegistry.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <NitroModulesCxx/CommonGlobals.hpp>
#include <unordered_set>

namespace margelo::nitro {

std::unordered_map<std::string, HybridObjectRegistry::HybridClass>& HybridObjectRegistry::getClassRegistry() {
  static std::unordered_map<std::string, HybridClass> classes = {
    {"HybridObject", HybridClass{HybridObject::HybridPrototype::get(), std::nullopt, {}}},
  };
  return classes;
}

void HybridObjectRegistry::registerHybridClass(const std::string& name, const std::shared_ptr<const Prototype>& prototype,
                                               std::optional<HybridFunction> constructor, std::vector<HybridFunction> staticMethods) {
#ifdef NITRO_DEBUG
  if (getClassRegistry().contains(name)) {
    throw std::runtime_error("HybridClass \"" + name + "\" is already registered.");
  }
  if (prototype == nullptr) {
    throw std::invalid_argument("Cannot register HybridClass \"" + name + "\" without a prototype.");
  }
  for (const auto& [registeredName, definition] : getClassRegistry()) {
    if (definition.prototype == prototype) {
      throw std::runtime_error("Cannot register HybridClass \"" + name + "\" - its prototype is already registered as \"" + registeredName + "\".");
    }
  }
  std::unordered_set<std::string> methodNames;
  for (const auto& method : staticMethods) {
    const auto& methodName = method.getName();
    if (methodName == "prototype" || methodName == "name" || methodName == "length" || methodName == "caller" || methodName == "arguments") {
      throw std::invalid_argument("Cannot register static method \"" + name + "." + methodName + "\" - this name is reserved by JavaScript functions.");
    }
    if (!methodNames.insert(methodName).second) {
      throw std::invalid_argument("Static method \"" + name + "." + methodName + "\" is registered more than once.");
    }
  }
#endif
  getClassRegistry().try_emplace(name, HybridClass{prototype, std::move(constructor), std::move(staticMethods)});
}

jsi::Function HybridObjectRegistry::getHybridClass(jsi::Runtime& runtime, const std::string& name) {
  {
    auto cache = JSICache::getOrCreateCache(runtime);
    auto cached = cache.getHybridClass(name);
    if (cached != nullptr) {
      return jsi::Value(runtime, *cached).asObject(runtime).asFunction(runtime);
    }
  }
  auto entry = getClassRegistry().find(name);
  if (entry == getClassRegistry().end()) {
    throw jsi::JSError(runtime, "HybridClass \"" + name + "\" is not registered. Regenerate Nitrogen bindings and rebuild the native app.");
  }
  const HybridClass& definition = entry->second;
  jsi::HostFunctionType construct;
  size_t argumentCount = 0;
  if (definition.constructor.has_value()) {
    construct = definition.constructor->getHostFunction();
    argumentCount = definition.constructor->getParamCount();
  } else {
    construct = [name](jsi::Runtime& runtime, const jsi::Value&, const jsi::Value*, size_t) -> jsi::Value {
      throw jsi::JSError(runtime, "HybridClass \"" + name + "\" has no public constructor.");
    };
  }
  auto constructor = jsi::Function::createFromHostFunction(runtime, PropNameIDCache::get(runtime, name),
                                                           static_cast<unsigned int>(argumentCount), std::move(construct));
  auto prototype = definition.prototype->getObject(runtime);
  CommonGlobals::Object::defineProperty(runtime, constructor, "prototype", PlainPropertyDescriptor{
    .configurable = false, .enumerable = false, .value = jsi::Value(runtime, prototype), .writable = false,
  });
  CommonGlobals::Object::defineProperty(runtime, prototype, "constructor", PlainPropertyDescriptor{
    .configurable = false, .enumerable = false, .value = jsi::Value(runtime, constructor), .writable = false,
  });
  for (const auto& method : definition.staticMethods) {
    CommonGlobals::Object::defineProperty(runtime, constructor, method.getName().c_str(), PlainPropertyDescriptor{
      .configurable = false, .enumerable = false, .value = method.toJSFunction(runtime), .writable = false,
    });
  }
  if (definition.prototype->hasBase()) {
    const auto& base = definition.prototype->getBase();
    for (const auto& [baseName, baseDefinition] : getClassRegistry()) {
      if (baseDefinition.prototype == base) {
        auto baseConstructor = getHybridClass(runtime, baseName);
        runtime.global().getPropertyAsObject(runtime, "Object").getPropertyAsFunction(runtime, "setPrototypeOf")
          .call(runtime, constructor, baseConstructor);
        break;
      }
    }
  }
  jsi::Function result = jsi::Value(runtime, constructor).asObject(runtime).asFunction(runtime);
  {
    auto cache = JSICache::getOrCreateCache(runtime);
    cache.setHybridClass(name, std::move(constructor));
  }
  return result;
}

bool HybridObjectRegistry::hasHybridObject(const std::string& name) {
  return getClassRegistry().contains(name);
}

std::vector<std::string> HybridObjectRegistry::getAllHybridObjectNames() {
  const auto& classes = getClassRegistry();
  std::vector<std::string> names;
  names.reserve(classes.size());
  for (const auto& entry : classes) {
    names.push_back(entry.first);
  }
  return names;
}

} // namespace margelo::nitro
