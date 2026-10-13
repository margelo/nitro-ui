//
//  HybridObjectRegistry.hpp
//  react-native-nitro
//
//  Created by Marc Rousavy on 22.07.24.
//

#pragma once

#include <NitroModulesCxx/HybridObject.hpp>
#include <string>
#include <optional>
#include <unordered_map>
#include <vector>

namespace margelo::nitro {

/**
 * Registers native HybridObject classes, their shared prototypes, constructors, and static methods.
 * JavaScript accesses each class through `NitroModules.getHybridClass(name)`.
 */
class HybridObjectRegistry {
public:
  HybridObjectRegistry() = delete;

public:
  /**
   * Register a class independently of whether JavaScript may construct it.
   * Use the same descriptor returned by instances of the registered class.
   */
  static void registerHybridClass(const std::string& name, const std::shared_ptr<const Prototype>& prototype,
                                  std::optional<HybridFunction> constructor = std::nullopt,
                                  std::vector<HybridFunction> staticMethods = {});

  /** The built-in HybridObject class is always available and has no public constructor. */
  static jsi::Function getHybridClass(jsi::Runtime& runtime, const std::string& name);

public:
  static bool hasHybridObject(const std::string& hybridObjectName);
  static std::vector<std::string> getAllHybridObjectNames();

private:
  struct HybridClass {
    std::shared_ptr<const Prototype> prototype;
    std::optional<HybridFunction> constructor;
    std::vector<HybridFunction> staticMethods;
  };
  static std::unordered_map<std::string, HybridClass>& getClassRegistry();
};

} // namespace margelo::nitro
