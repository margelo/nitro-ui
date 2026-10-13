#include <NitroModulesCxx/HybridFunction.hpp>
#include <NitroModulesCxx/HybridObject.hpp>

namespace margelo::nitro {

std::string HybridFunction::getHybridObjectClassName(HybridObject& instance) {
  return instance.getHybridPrototype()->getName();
}

} // namespace margelo::nitro
