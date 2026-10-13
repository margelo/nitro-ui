//
//  HybridPrototypeRegistry.hpp
//  react-native-nitro
//
//  Created by Marc Rousavy on 22.07.24.
//

#pragma once

#include <NitroModulesCxx/Prototype.hpp>
#include <string>
#include <unordered_map>
#include <vector>

namespace margelo::nitro {

/** Registers shared type descriptors for lookup through NitroModules.getHybridClass(name). */
class HybridPrototypeRegistry {
public:
  HybridPrototypeRegistry() = delete;

  /** Register the same descriptor returned by instances of this type. */
  static void registerHybridPrototype(const std::shared_ptr<const Prototype>& prototype);

  /** The built-in HybridObject type is always available and has no public constructor. */
  static jsi::Function getHybridClass(jsi::Runtime& runtime, const std::string& name);

  static bool hasHybridObject(const std::string& name);
  static std::vector<std::string> getAllHybridObjectNames();

private:
  static std::unordered_map<std::string, std::shared_ptr<const Prototype>>& getRegistry();
};

} // namespace margelo::nitro
