//
//  HybridPrototypeRegistry.cpp
//  react-native-nitro
//
//  Created by Marc Rousavy on 22.07.24.
//

#include <NitroModulesCxx/HybridPrototypeRegistry.hpp>
#include <NitroModulesCxx/HybridObject.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <cassert>

namespace margelo::nitro {

std::unordered_map<std::string, std::shared_ptr<const Prototype>>& HybridPrototypeRegistry::getRegistry() {
  static std::unordered_map<std::string, std::shared_ptr<const Prototype>> prototypes = {
    {"HybridObject", HybridObject::HybridPrototype::get()},
  };
  return prototypes;
}

void HybridPrototypeRegistry::registerHybridPrototype(const std::shared_ptr<const Prototype>& prototype) {
#ifdef NITRO_DEBUG
  assert(prototype != nullptr && "Cannot register a null HybridObject prototype.");
#endif
  auto& registry = getRegistry();
  registry.try_emplace(prototype->getName(), prototype);
}

jsi::Function HybridPrototypeRegistry::getHybridClass(jsi::Runtime& runtime, const std::string& name) {
  const auto& registry = getRegistry();
  auto entry = registry.find(name);
  if (entry == registry.end()) {
    throw jsi::JSError(runtime, "HybridClass \"" + name + "\" is not registered. Regenerate Nitrogen bindings and rebuild the native app.");
  }
  return entry->second->getOrCreateJSClass(runtime).constructor.getFunction(runtime);
}

bool HybridPrototypeRegistry::hasHybridObject(const std::string& name) {
  return getRegistry().contains(name);
}

std::vector<std::string> HybridPrototypeRegistry::getAllHybridObjectNames() {
  const auto& registry = getRegistry();
  std::vector<std::string> names;
  names.reserve(registry.size());
  for (const auto& entry : registry) {
    names.push_back(entry.first);
  }
  return names;
}

} // namespace margelo::nitro
